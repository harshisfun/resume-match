import {
  AnalyzeRequestSchema,
  AnalyzeResponseSchema,
  MAX_INPUT_CHARS,
  estimateTokens,
  estimateTotalTokens,
  isWithinTokenBudget,
  PROMPT_OVERHEAD_TOKENS,
  MAX_TOTAL_TOKENS,
} from "@/lib/types";

describe("AnalyzeRequestSchema", () => {
  it("validates correct input", () => {
    const result = AnalyzeRequestSchema.safeParse({
      jobDescription: "Software Engineer role requiring React and Node.js",
      resume: "Experienced developer with 5 years in React",
    });
    expect(result.success).toBe(true);
  });

  it("rejects empty job description", () => {
    const result = AnalyzeRequestSchema.safeParse({
      jobDescription: "",
      resume: "Some resume content",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe(
        "Job description is required"
      );
    }
  });

  it("rejects empty resume", () => {
    const result = AnalyzeRequestSchema.safeParse({
      jobDescription: "Some JD",
      resume: "",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe("Resume is required");
    }
  });

  it("rejects oversized job description", () => {
    const result = AnalyzeRequestSchema.safeParse({
      jobDescription: "x".repeat(MAX_INPUT_CHARS + 1),
      resume: "Some resume",
    });
    expect(result.success).toBe(false);
  });

  it("rejects oversized resume", () => {
    const result = AnalyzeRequestSchema.safeParse({
      jobDescription: "Some JD",
      resume: "x".repeat(MAX_INPUT_CHARS + 1),
    });
    expect(result.success).toBe(false);
  });
});

describe("AnalyzeResponseSchema", () => {
  const validResponse = {
    matchScore: 72,
    missingKeywords: ["Kubernetes", "Docker"],
    sentenceSuggestions: [
      {
        original: "Worked on web apps",
        suggested: "Developed and maintained production web applications",
        reason: "More specific language matching JD requirements",
      },
    ],
    structuralRecommendations: [
      {
        recommendation: "Add a dedicated skills section",
        priority: "high" as const,
      },
    ],
  };

  it("validates correct LLM output", () => {
    const result = AnalyzeResponseSchema.safeParse(validResponse);
    expect(result.success).toBe(true);
  });

  it("rejects missing fields", () => {
    const result = AnalyzeResponseSchema.safeParse({
      matchScore: 72,
      // missing other fields
    });
    expect(result.success).toBe(false);
  });

  it("rejects negative matchScore", () => {
    const result = AnalyzeResponseSchema.safeParse({
      ...validResponse,
      matchScore: -5,
    });
    expect(result.success).toBe(false);
  });

  it("rejects matchScore over 100", () => {
    const result = AnalyzeResponseSchema.safeParse({
      ...validResponse,
      matchScore: 105,
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid priority values", () => {
    const result = AnalyzeResponseSchema.safeParse({
      ...validResponse,
      structuralRecommendations: [
        { recommendation: "Do something", priority: "critical" },
      ],
    });
    expect(result.success).toBe(false);
  });

  it("accepts empty arrays for suggestions and recommendations", () => {
    const result = AnalyzeResponseSchema.safeParse({
      matchScore: 95,
      missingKeywords: [],
      sentenceSuggestions: [],
      structuralRecommendations: [],
    });
    expect(result.success).toBe(true);
  });
});

describe("Token estimation", () => {
  it("estimates tokens as roughly chars/4", () => {
    expect(estimateTokens("hello world")).toBe(3); // 11 chars / 4 = 2.75 → ceil = 3
  });

  it("estimates total tokens including overhead", () => {
    const jd = "a".repeat(400); // 100 tokens
    const resume = "b".repeat(400); // 100 tokens
    expect(estimateTotalTokens(jd, resume)).toBe(
      100 + 100 + PROMPT_OVERHEAD_TOKENS
    );
  });

  it("reports within budget for reasonable inputs", () => {
    expect(isWithinTokenBudget("short JD", "short resume")).toBe(true);
  });

  it("reports over budget for huge inputs", () => {
    const huge = "x".repeat(MAX_TOTAL_TOKENS * 4); // way over
    expect(isWithinTokenBudget(huge, huge)).toBe(false);
  });
});
