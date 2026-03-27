import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import {
  AnalyzeRequestSchema,
  AnalyzeResponseSchema,
  isWithinTokenBudget,
} from "@/lib/types";
import { SYSTEM_PROMPT, ANALYZE_TOOL, buildMessages } from "@/lib/prompt";

// Vercel Pro required for >10s timeout
export const maxDuration = 30;

export async function POST(request: NextRequest) {
  // ── Env validation ──────────────────────────────────
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Server configuration error. Please contact the administrator." },
      { status: 500 }
    );
  }

  // ── Parse + validate input ──────────────────────────
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON in request body" },
      { status: 400 }
    );
  }

  const parsed = AnalyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return NextResponse.json(
      { error: firstIssue?.message ?? "Invalid input" },
      { status: 400 }
    );
  }

  const { jobDescription, resume } = parsed.data;

  // ── Token budget check ──────────────────────────────
  if (!isWithinTokenBudget(jobDescription, resume)) {
    return NextResponse.json(
      { error: "Input too long for analysis. Please shorten your job description or resume." },
      { status: 400 }
    );
  }

  // ── Call Claude API ─────────────────────────────────
  const client = new Anthropic({ apiKey });

  try {
    const response = await client.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 4096,
      system: SYSTEM_PROMPT,
      tools: [ANALYZE_TOOL],
      tool_choice: { type: "tool", name: "provide_analysis" },
      messages: buildMessages(jobDescription, resume),
    });

    // ── Extract tool use result ─────────────────────────
    const toolUseBlock = response.content.find(
      (block) => block.type === "tool_use"
    );

    if (!toolUseBlock || toolUseBlock.type !== "tool_use") {
      return NextResponse.json(
        { error: "Analysis produced unexpected results, please try again" },
        { status: 502 }
      );
    }

    // ── Validate LLM output with Zod ────────────────────
    const analysisResult = AnalyzeResponseSchema.safeParse(toolUseBlock.input);

    if (!analysisResult.success) {
      return NextResponse.json(
        { error: "Analysis produced unexpected results, please try again" },
        { status: 502 }
      );
    }

    return NextResponse.json(analysisResult.data);
  } catch (error: unknown) {
    // ── Handle Anthropic API errors ─────────────────────
    if (error instanceof Anthropic.AuthenticationError) {
      return NextResponse.json(
        { error: "Server configuration error. Please contact the administrator." },
        { status: 500 }
      );
    }

    if (error instanceof Anthropic.RateLimitError) {
      return NextResponse.json(
        { error: "Service temporarily unavailable. Please try again in a moment." },
        { status: 503 }
      );
    }

    if (
      error instanceof Anthropic.APIConnectionError ||
      error instanceof Anthropic.InternalServerError
    ) {
      return NextResponse.json(
        { error: "Service temporarily unavailable. Please try again in a moment." },
        { status: 503 }
      );
    }

    // Unknown error
    console.error("Unexpected error in /api/analyze:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred. Please try again." },
      { status: 500 }
    );
  }
}
