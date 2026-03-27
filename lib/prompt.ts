import type { Tool, MessageParam } from "@anthropic-ai/sdk/resources/messages";

// ─── System Prompt ───────────────────────────────────────
export const SYSTEM_PROMPT = `You are a resume analysis tool. Your job is to compare a job description against a candidate's resume and provide structured feedback.

CRITICAL RULES — NO EXCEPTIONS:
- You MUST NOT invent, fabricate, or inflate any experience, skill, number, or achievement.
- You MUST NOT add skills the candidate does not have.
- Your job is to identify gaps and suggest how to present EXISTING experience more effectively.
- If a skill or experience is entirely missing from the resume, report it in missingKeywords, NOT in sentenceSuggestions.
- The sentenceSuggestions array should only contain rewording of content that already exists in the resume.
- If no sentences can be meaningfully reworded, return an empty sentenceSuggestions array.

MATCH SCORE SEMANTICS:
- 0-30: Very few JD requirements met. Major skill and experience gaps.
- 31-50: Some overlap but major gaps remain. Candidate is underqualified for most requirements.
- 51-74: Reasonable match with notable gaps. Candidate meets core requirements but missing some key areas.
- 75-89: Strong match with minor gaps. Candidate is well-qualified, small adjustments could help.
- 90-100: Near-perfect alignment. Resume closely matches all JD requirements.

KEYWORD EXTRACTION RULES:
- Extract hard skills (programming languages, frameworks, tools)
- Extract soft skills only if the JD emphasizes them specifically (not generic "team player" filler)
- Extract technologies, platforms, and methodologies
- Extract certifications and domain-specific terms
- Ignore generic filler phrases unless the JD mentions them repeatedly

STRUCTURAL RECOMMENDATION PRIORITIES:
- HIGH: Missing a section the JD explicitly requires (e.g., no skills section when JD lists 10+ required skills)
- MEDIUM: Section exists but is poorly ordered or undersized relative to JD emphasis
- LOW: Nice-to-have improvements (e.g., adding a summary statement, reordering sections)`;

// ─── Tool Definition ─────────────────────────────────────
export const ANALYZE_TOOL: Tool = {
  name: "provide_analysis",
  description:
    "Provide a structured analysis comparing the resume against the job description.",
  input_schema: {
    type: "object" as const,
    properties: {
      matchScore: {
        type: "number",
        description:
          "Match score from 0-100 indicating how well the resume matches the job description.",
        minimum: 0,
        maximum: 100,
      },
      missingKeywords: {
        type: "array",
        items: { type: "string" },
        description:
          "Keywords, skills, or qualifications from the JD that are missing from the resume.",
      },
      sentenceSuggestions: {
        type: "array",
        items: {
          type: "object",
          properties: {
            original: {
              type: "string",
              description:
                "The relevant section or sentence from the resume being suggested for improvement.",
            },
            suggested: {
              type: "string",
              description:
                "The suggested rewording that better aligns with the JD while preserving all facts.",
            },
            reason: {
              type: "string",
              description: "Why this change improves alignment with the JD.",
            },
          },
          required: ["original", "suggested", "reason"],
        },
        description:
          "Sentence-level rewording suggestions for existing resume content. Empty if no improvements needed.",
      },
      structuralRecommendations: {
        type: "array",
        items: {
          type: "object",
          properties: {
            recommendation: {
              type: "string",
              description: "The specific structural change recommended.",
            },
            priority: {
              type: "string",
              enum: ["high", "medium", "low"],
              description: "Priority level of this recommendation.",
            },
          },
          required: ["recommendation", "priority"],
        },
        description:
          "Recommendations about resume structure, section ordering, and missing sections.",
      },
    },
    required: [
      "matchScore",
      "missingKeywords",
      "sentenceSuggestions",
      "structuralRecommendations",
    ],
  },
};

// ─── Message Builder ─────────────────────────────────────
export function buildMessages(
  jobDescription: string,
  resume: string
): MessageParam[] {
  return [
    {
      role: "user",
      content: `Analyze how well this resume matches the following job description. Use the provide_analysis tool to return your structured analysis.

JOB DESCRIPTION:
---
${jobDescription}
---

RESUME:
---
${resume}
---

Provide your analysis using the provide_analysis tool. Remember: NEVER fabricate or inflate any experience. Only suggest rewording of content that already exists in the resume.`,
    },
  ];
}
