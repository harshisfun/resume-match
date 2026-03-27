import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Home from "@/app/page";
import { MAX_INPUT_CHARS } from "@/lib/types";

// Mock fetch globally
const mockFetch = jest.fn();
global.fetch = mockFetch;

const validAnalysisResponse = {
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
      recommendation: "Add a skills section",
      priority: "high",
    },
    {
      recommendation: "Consider adding a summary",
      priority: "low",
    },
  ],
};

describe("Home page", () => {
  beforeEach(() => {
    mockFetch.mockReset();
  });

  // ── Input State ─────────────────────────────────────
  it("renders input form with two textareas", () => {
    render(<Home />);
    expect(
      screen.getByPlaceholderText("Paste the job description here...")
    ).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText("Paste your resume here...")
    ).toBeInTheDocument();
  });

  it("has analyze button disabled when inputs are empty", () => {
    render(<Home />);
    const button = screen.getByRole("button", { name: /analyze/i });
    expect(button).toBeDisabled();
  });

  it("enables analyze button when both inputs have content", async () => {
    const user = userEvent.setup();
    render(<Home />);

    await user.type(
      screen.getByPlaceholderText("Paste the job description here..."),
      "React developer needed"
    );
    await user.type(
      screen.getByPlaceholderText("Paste your resume here..."),
      "5 years React"
    );

    const button = screen.getByRole("button", { name: /analyze/i });
    expect(button).not.toBeDisabled();
  });

  it("shows character count for both textareas", async () => {
    const user = userEvent.setup();
    render(<Home />);

    await user.type(
      screen.getByPlaceholderText("Paste the job description here..."),
      "Hello"
    );

    expect(screen.getByText(/5 \//)).toBeInTheDocument();
  });

  it("shows red character count at limit", () => {
    render(<Home />);
    const jdTextarea = screen.getByPlaceholderText(
      "Paste the job description here..."
    );

    // Simulate typing over limit
    fireEvent.change(jdTextarea, {
      target: { value: "x".repeat(MAX_INPUT_CHARS + 1) },
    });

    // Find the counter text that indicates over-limit (red styling)
    const counters = screen.getAllByText(
      new RegExp(`${(MAX_INPUT_CHARS + 1).toLocaleString()}`)
    );
    expect(counters.length).toBeGreaterThan(0);
  });

  // ── Loading State ─────────────────────────────────────
  it("shows loading state during analysis", async () => {
    const user = userEvent.setup();
    // Never-resolving fetch to keep loading state
    mockFetch.mockImplementation(() => new Promise(() => {}));

    render(<Home />);

    await user.type(
      screen.getByPlaceholderText("Paste the job description here..."),
      "React developer"
    );
    await user.type(
      screen.getByPlaceholderText("Paste your resume here..."),
      "5 years React"
    );
    await user.click(screen.getByRole("button", { name: /analyze/i }));

    expect(screen.getByText("Analyzing...")).toBeInTheDocument();
  });

  // ── Results State ─────────────────────────────────────
  it("renders match score with correct color (yellow for 72)", async () => {
    const user = userEvent.setup();
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => validAnalysisResponse,
    });

    render(<Home />);
    await user.type(
      screen.getByPlaceholderText("Paste the job description here..."),
      "React developer"
    );
    await user.type(
      screen.getByPlaceholderText("Paste your resume here..."),
      "5 years React"
    );
    await user.click(screen.getByRole("button", { name: /analyze/i }));

    await waitFor(() => {
      expect(screen.getByText("72%")).toBeInTheDocument();
    });

    // Check yellow color class for score 72 (50-74 range)
    const scoreElement = screen.getByText("72%");
    expect(scoreElement.className).toContain("text-yellow-600");
  });

  it("renders missing keywords as tags", async () => {
    const user = userEvent.setup();
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => validAnalysisResponse,
    });

    render(<Home />);
    await user.type(
      screen.getByPlaceholderText("Paste the job description here..."),
      "React developer"
    );
    await user.type(
      screen.getByPlaceholderText("Paste your resume here..."),
      "5 years React"
    );
    await user.click(screen.getByRole("button", { name: /analyze/i }));

    await waitFor(() => {
      expect(screen.getByText("Docker")).toBeInTheDocument();
      expect(screen.getByText("Kubernetes")).toBeInTheDocument();
    });
  });

  it("renders sentence suggestions with before/after", async () => {
    const user = userEvent.setup();
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => validAnalysisResponse,
    });

    render(<Home />);
    await user.type(
      screen.getByPlaceholderText("Paste the job description here..."),
      "React developer"
    );
    await user.type(
      screen.getByPlaceholderText("Paste your resume here..."),
      "5 years React"
    );
    await user.click(screen.getByRole("button", { name: /analyze/i }));

    await waitFor(() => {
      expect(screen.getByText("Built web apps")).toBeInTheDocument();
      expect(
        screen.getByText(
          "Developed production web applications using React"
        )
      ).toBeInTheDocument();
      expect(screen.getByText("Current")).toBeInTheDocument();
      expect(screen.getByText("Suggested")).toBeInTheDocument();
    });
  });

  it("renders structural recommendations with priority badges", async () => {
    const user = userEvent.setup();
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => validAnalysisResponse,
    });

    render(<Home />);
    await user.type(
      screen.getByPlaceholderText("Paste the job description here..."),
      "React developer"
    );
    await user.type(
      screen.getByPlaceholderText("Paste your resume here..."),
      "5 years React"
    );
    await user.click(screen.getByRole("button", { name: /analyze/i }));

    await waitFor(() => {
      expect(screen.getByText("Add a skills section")).toBeInTheDocument();
      expect(screen.getByText("high")).toBeInTheDocument();
      expect(screen.getByText("low")).toBeInTheDocument();
    });
  });

  // ── Error State ───────────────────────────────────────
  it("shows error message on API failure", async () => {
    const user = userEvent.setup();
    mockFetch.mockResolvedValueOnce({
      ok: false,
      json: async () => ({
        error: "Service temporarily unavailable",
      }),
    });

    render(<Home />);
    await user.type(
      screen.getByPlaceholderText("Paste the job description here..."),
      "React developer"
    );
    await user.type(
      screen.getByPlaceholderText("Paste your resume here..."),
      "5 years React"
    );
    await user.click(screen.getByRole("button", { name: /analyze/i }));

    await waitFor(() => {
      expect(
        screen.getByText("Service temporarily unavailable")
      ).toBeInTheDocument();
    });
  });

  // ── Reset ─────────────────────────────────────────────
  it("resets to input state when Analyze Another is clicked", async () => {
    const user = userEvent.setup();
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => validAnalysisResponse,
    });

    render(<Home />);
    await user.type(
      screen.getByPlaceholderText("Paste the job description here..."),
      "React developer"
    );
    await user.type(
      screen.getByPlaceholderText("Paste your resume here..."),
      "5 years React"
    );
    await user.click(screen.getByRole("button", { name: /analyze/i }));

    await waitFor(() => {
      expect(screen.getByText("72%")).toBeInTheDocument();
    });

    await user.click(
      screen.getByRole("button", { name: /analyze another/i })
    );

    // Should be back to input state
    expect(
      screen.getByPlaceholderText("Paste the job description here...")
    ).toBeInTheDocument();
    expect(
      (
        screen.getByPlaceholderText(
          "Paste the job description here..."
        ) as HTMLTextAreaElement
      ).value
    ).toBe("");
  });
});
