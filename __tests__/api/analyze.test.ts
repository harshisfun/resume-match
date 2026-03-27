/**
 * @jest-environment node
 */
import { POST } from "@/app/api/analyze/route";
import { NextRequest } from "next/server";
import { MAX_INPUT_CHARS } from "@/lib/types";

// Mock the Anthropic SDK
const mockCreate = jest.fn();

jest.mock("@anthropic-ai/sdk", () => {
  class MockError extends Error {
    status: number;
    constructor(message: string, status: number) {
      super(message);
      this.status = status;
    }
  }

  const MockAnthropic = jest.fn().mockImplementation(() => ({
    messages: { create: mockCreate },
  }));

  // Attach error classes as static properties
  (MockAnthropic as Record<string, unknown>).AuthenticationError = class extends MockError {
    constructor(m: string) { super(m, 401); this.name = "AuthenticationError"; }
  };
  (MockAnthropic as Record<string, unknown>).RateLimitError = class extends MockError {
    constructor(m: string) { super(m, 429); this.name = "RateLimitError"; }
  };
  (MockAnthropic as Record<string, unknown>).APIConnectionError = class extends MockError {
    constructor(m: string) { super(m, 0); this.name = "APIConnectionError"; }
  };
  (MockAnthropic as Record<string, unknown>).InternalServerError = class extends MockError {
    constructor(m: string) { super(m, 500); this.name = "InternalServerError"; }
  };

  return {
    __esModule: true,
    default: MockAnthropic,
  };
});

import Anthropic from "@anthropic-ai/sdk";

function makeRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost:3000/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

const validToolResponse = {
  content: [
    {
      type: "tool_use",
      id: "test",
      name: "provide_analysis",
      input: {
        matchScore: 72,
        missingKeywords: ["Docker", "Kubernetes"],
        sentenceSuggestions: [
          {
            original: "Built web apps",
            suggested: "Developed production web applications using React",
            reason: "Better alignment with JD tech requirements",
          },
        ],
        structuralRecommendations: [
          {
            recommendation: "Add a skills section listing technologies",
            priority: "high",
          },
        ],
      },
    },
  ],
};

describe("POST /api/analyze", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = { ...originalEnv, ANTHROPIC_API_KEY: "test-key" };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  // ── Input Validation ──────────────────────────────────
  it("returns 400 for empty job description", async () => {
    const response = await POST(
      makeRequest({ jobDescription: "", resume: "My resume" })
    );
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toContain("Job description is required");
  });

  it("returns 400 for empty resume", async () => {
    const response = await POST(
      makeRequest({ jobDescription: "A job", resume: "" })
    );
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error).toContain("Resume is required");
  });

  it("returns 400 for input exceeding character limit", async () => {
    const response = await POST(
      makeRequest({
        jobDescription: "x".repeat(MAX_INPUT_CHARS + 1),
        resume: "My resume",
      })
    );
    expect(response.status).toBe(400);
  });

  // ── Happy Path ────────────────────────────────────────
  it("returns 200 with valid analysis", async () => {
    mockCreate.mockResolvedValueOnce(validToolResponse);

    const response = await POST(
      makeRequest({
        jobDescription: "Looking for a React developer",
        resume: "5 years of React experience",
      })
    );
    expect(response.status).toBe(200);

    const data = await response.json();
    expect(data.matchScore).toBe(72);
    expect(data.missingKeywords).toEqual(["Docker", "Kubernetes"]);
    expect(data.sentenceSuggestions).toHaveLength(1);
    expect(data.structuralRecommendations).toHaveLength(1);
  });

  // ── LLM Output Errors ────────────────────────────────
  it("returns 502 when Claude returns malformed output", async () => {
    mockCreate.mockResolvedValueOnce({
      content: [
        {
          type: "tool_use",
          id: "test",
          name: "provide_analysis",
          input: {
            matchScore: "not a number",
            missingKeywords: "should be array",
          },
        },
      ],
    });

    const response = await POST(
      makeRequest({ jobDescription: "A job", resume: "A resume" })
    );
    expect(response.status).toBe(502);
    const data = await response.json();
    expect(data.error).toContain("unexpected results");
  });

  it("returns 502 when Claude returns no tool use block", async () => {
    mockCreate.mockResolvedValueOnce({
      content: [{ type: "text", text: "I can't do that" }],
    });

    const response = await POST(
      makeRequest({ jobDescription: "A job", resume: "A resume" })
    );
    expect(response.status).toBe(502);
  });

  // ── API Errors ────────────────────────────────────────
  it("returns 503 when Claude API connection fails", async () => {
    const ErrorClass = (Anthropic as unknown as Record<string, new (m: string) => Error>)
      .APIConnectionError;
    mockCreate.mockRejectedValueOnce(new ErrorClass("Connection failed"));

    const response = await POST(
      makeRequest({ jobDescription: "A job", resume: "A resume" })
    );
    expect(response.status).toBe(503);
  });

  it("returns 503 when Claude API rate limits", async () => {
    const ErrorClass = (Anthropic as unknown as Record<string, new (m: string) => Error>)
      .RateLimitError;
    mockCreate.mockRejectedValueOnce(new ErrorClass("Rate limited"));

    const response = await POST(
      makeRequest({ jobDescription: "A job", resume: "A resume" })
    );
    expect(response.status).toBe(503);
  });

  it("returns 500 when API key is missing", async () => {
    delete process.env.ANTHROPIC_API_KEY;

    const response = await POST(
      makeRequest({ jobDescription: "A job", resume: "A resume" })
    );
    expect(response.status).toBe(500);
    const data = await response.json();
    expect(data.error).toContain("configuration error");
  });
});
