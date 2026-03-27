import { SYSTEM_PROMPT, ANALYZE_TOOL, buildMessages } from "@/lib/prompt";

describe("SYSTEM_PROMPT", () => {
  it("contains the no-fabrication constraint", () => {
    expect(SYSTEM_PROMPT).toContain("MUST NOT invent, fabricate, or inflate");
  });

  it("contains match score semantics", () => {
    expect(SYSTEM_PROMPT).toContain("0-30:");
    expect(SYSTEM_PROMPT).toContain("31-50:");
    expect(SYSTEM_PROMPT).toContain("51-74:");
    expect(SYSTEM_PROMPT).toContain("75-89:");
    expect(SYSTEM_PROMPT).toContain("90-100:");
  });

  it("contains priority definitions", () => {
    expect(SYSTEM_PROMPT).toContain("HIGH:");
    expect(SYSTEM_PROMPT).toContain("MEDIUM:");
    expect(SYSTEM_PROMPT).toContain("LOW:");
  });
});

describe("ANALYZE_TOOL", () => {
  it("has the correct tool name", () => {
    expect(ANALYZE_TOOL.name).toBe("provide_analysis");
  });

  it("requires all response fields", () => {
    const required = (ANALYZE_TOOL.input_schema as Record<string, unknown>)
      .required as string[];
    expect(required).toContain("matchScore");
    expect(required).toContain("missingKeywords");
    expect(required).toContain("sentenceSuggestions");
    expect(required).toContain("structuralRecommendations");
  });

  it("defines matchScore with min 0 and max 100", () => {
    const props = (
      ANALYZE_TOOL.input_schema as Record<string, Record<string, unknown>>
    ).properties as Record<string, Record<string, unknown>>;
    expect(props.matchScore.minimum).toBe(0);
    expect(props.matchScore.maximum).toBe(100);
  });
});

describe("buildMessages", () => {
  it("returns an array with one user message", () => {
    const messages = buildMessages("JD text", "Resume text");
    expect(messages).toHaveLength(1);
    expect(messages[0].role).toBe("user");
  });

  it("includes both JD and resume in the message content", () => {
    const messages = buildMessages("Senior React Developer", "5 years React");
    const content = messages[0].content as string;
    expect(content).toContain("Senior React Developer");
    expect(content).toContain("5 years React");
  });

  it("includes instruction to use the tool", () => {
    const messages = buildMessages("JD", "Resume");
    const content = messages[0].content as string;
    expect(content).toContain("provide_analysis");
  });

  it("includes the no-fabrication reminder in the user message", () => {
    const messages = buildMessages("JD", "Resume");
    const content = messages[0].content as string;
    expect(content).toContain("NEVER fabricate");
  });
});
