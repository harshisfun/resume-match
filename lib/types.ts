import { z } from "zod";

// ─── Constants ───────────────────────────────────────────
export const MAX_INPUT_CHARS = 15_000;
export const PROMPT_OVERHEAD_TOKENS = 3_000; // system prompt + tool def + response budget
export const MAX_TOTAL_TOKENS = 150_000; // Sonnet context window

// ─── Request Schema ──────────────────────────────────────
export const AnalyzeRequestSchema = z.object({
  jobDescription: z
    .string()
    .min(1, "Job description is required")
    .max(MAX_INPUT_CHARS, `Job description must be under ${MAX_INPUT_CHARS.toLocaleString()} characters`),
  resume: z
    .string()
    .min(1, "Resume is required")
    .max(MAX_INPUT_CHARS, `Resume must be under ${MAX_INPUT_CHARS.toLocaleString()} characters`),
});

export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

// ─── Response Schema ─────────────────────────────────────
const PrioritySchema = z.enum(["high", "medium", "low"]);

const SentenceSuggestionSchema = z.object({
  original: z.string(),
  suggested: z.string(),
  reason: z.string(),
});

const StructuralRecommendationSchema = z.object({
  recommendation: z.string(),
  priority: PrioritySchema,
});

export const AnalyzeResponseSchema = z.object({
  matchScore: z.number().min(0).max(100),
  missingKeywords: z.array(z.string()),
  sentenceSuggestions: z.array(SentenceSuggestionSchema),
  structuralRecommendations: z.array(StructuralRecommendationSchema),
});

export type AnalyzeResponse = z.infer<typeof AnalyzeResponseSchema>;
export type SentenceSuggestion = z.infer<typeof SentenceSuggestionSchema>;
export type StructuralRecommendation = z.infer<typeof StructuralRecommendationSchema>;

// ─── Token Estimation ────────────────────────────────────
// Rough estimate: ~4 chars per token for English text
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export function estimateTotalTokens(
  jobDescription: string,
  resume: string
): number {
  return (
    estimateTokens(jobDescription) +
    estimateTokens(resume) +
    PROMPT_OVERHEAD_TOKENS
  );
}

export function isWithinTokenBudget(
  jobDescription: string,
  resume: string
): boolean {
  return estimateTotalTokens(jobDescription, resume) <= MAX_TOTAL_TOKENS;
}
