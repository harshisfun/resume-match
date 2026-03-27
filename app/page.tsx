"use client";

import { useState } from "react";
import type { AnalyzeResponse } from "@/lib/types";
import { MAX_INPUT_CHARS, estimateTotalTokens, MAX_TOTAL_TOKENS } from "@/lib/types";

type AppState = "input" | "loading" | "results" | "error";

export default function Home() {
  const [jobDescription, setJobDescription] = useState("");
  const [resume, setResume] = useState("");
  const [state, setState] = useState<AppState>("input");
  const [results, setResults] = useState<AnalyzeResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  const jdOverLimit = jobDescription.length > MAX_INPUT_CHARS;
  const resumeOverLimit = resume.length > MAX_INPUT_CHARS;
  const estimatedTokens = estimateTotalTokens(jobDescription, resume);
  const tokenOverBudget = estimatedTokens > MAX_TOTAL_TOKENS;
  const canSubmit =
    jobDescription.trim().length > 0 &&
    resume.trim().length > 0 &&
    !jdOverLimit &&
    !resumeOverLimit &&
    !tokenOverBudget &&
    state !== "loading";

  async function handleAnalyze() {
    setState("loading");
    setErrorMessage("");

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobDescription, resume }),
      });

      const data = await response.json();

      if (!response.ok) {
        setState("error");
        setErrorMessage(data.error ?? "An unexpected error occurred");
        return;
      }

      setResults(data as AnalyzeResponse);
      setState("results");
    } catch {
      setState("error");
      setErrorMessage(
        "Connection failed. Please check your internet and try again."
      );
    }
  }

  function handleReset() {
    setState("input");
    setResults(null);
    setErrorMessage("");
    setJobDescription("");
    setResume("");
  }

  function getScoreColor(score: number): string {
    if (score < 50) return "text-red-600";
    if (score < 75) return "text-yellow-600";
    return "text-green-600";
  }

  function getScoreBgColor(score: number): string {
    if (score < 50) return "bg-red-50 border-red-200";
    if (score < 75) return "bg-yellow-50 border-yellow-200";
    return "bg-green-50 border-green-200";
  }

  function getPriorityBadge(priority: "high" | "medium" | "low") {
    const styles = {
      high: "bg-red-100 text-red-800",
      medium: "bg-yellow-100 text-yellow-800",
      low: "bg-green-100 text-green-800",
    };
    return (
      <span
        className={`inline-block px-2 py-0.5 text-xs font-medium rounded ${styles[priority]}`}
      >
        {priority}
      </span>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">
            Resume Match Analyzer
          </h1>
          <p className="mt-2 text-gray-600">
            Paste a job description and your resume to see how well they match
          </p>
        </div>

        {/* Error Banner */}
        {state === "error" && (
          <div
            className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between"
            role="alert"
          >
            <p className="text-red-800">{errorMessage}</p>
            <button
              onClick={handleAnalyze}
              className="ml-4 px-4 py-1.5 text-sm bg-red-100 text-red-800 rounded hover:bg-red-200 transition-colors"
            >
              Retry
            </button>
          </div>
        )}

        {/* Input Section */}
        {(state === "input" || state === "loading" || state === "error") && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Job Description */}
              <div>
                <label
                  htmlFor="jd"
                  className="block text-sm font-medium text-gray-700 mb-2"
                >
                  Job Description
                </label>
                <textarea
                  id="jd"
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  placeholder="Paste the job description here..."
                  className={`w-full h-64 p-3 border rounded-lg resize-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 ${
                    jdOverLimit ? "border-red-500" : "border-gray-300"
                  }`}
                  readOnly={state === "loading"}
                />
                <p
                  className={`mt-1 text-sm ${
                    jdOverLimit ? "text-red-600 font-medium" : "text-gray-500"
                  }`}
                >
                  {jobDescription.length.toLocaleString()} /{" "}
                  {MAX_INPUT_CHARS.toLocaleString()} characters
                </p>
              </div>

              {/* Resume */}
              <div>
                <label
                  htmlFor="resume"
                  className="block text-sm font-medium text-gray-700 mb-2"
                >
                  Your Resume
                </label>
                <textarea
                  id="resume"
                  value={resume}
                  onChange={(e) => setResume(e.target.value)}
                  placeholder="Paste your resume here..."
                  className={`w-full h-64 p-3 border rounded-lg resize-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-900 ${
                    resumeOverLimit ? "border-red-500" : "border-gray-300"
                  }`}
                  readOnly={state === "loading"}
                />
                <p
                  className={`mt-1 text-sm ${
                    resumeOverLimit
                      ? "text-red-600 font-medium"
                      : "text-gray-500"
                  }`}
                >
                  {resume.length.toLocaleString()} /{" "}
                  {MAX_INPUT_CHARS.toLocaleString()} characters
                </p>
              </div>
            </div>

            {/* Token budget warning */}
            {tokenOverBudget && (
              <p className="text-sm text-red-600 font-medium text-center">
                Combined input is too long for analysis. Please shorten your
                texts.
              </p>
            )}

            {/* Analyze Button */}
            <div className="text-center">
              <button
                onClick={handleAnalyze}
                disabled={!canSubmit}
                className="px-8 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
              >
                {state === "loading" ? (
                  <span className="flex items-center gap-2">
                    <svg
                      className="animate-spin h-5 w-5"
                      viewBox="0 0 24 24"
                      fill="none"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                      />
                    </svg>
                    Analyzing...
                  </span>
                ) : (
                  "Analyze"
                )}
              </button>
            </div>
          </div>
        )}

        {/* Results Section */}
        {state === "results" && results && (
          <div className="space-y-6">
            {/* Match Score */}
            <div
              className={`p-6 rounded-lg border text-center ${getScoreBgColor(results.matchScore)}`}
            >
              <p className="text-sm font-medium text-gray-600 mb-1">
                Match Score
              </p>
              <p
                className={`text-6xl font-bold ${getScoreColor(results.matchScore)}`}
              >
                {results.matchScore}%
              </p>
            </div>

            {/* Missing Keywords */}
            {results.missingKeywords.length > 0 && (
              <div className="p-6 bg-white rounded-lg border border-gray-200">
                <h2 className="text-lg font-semibold text-gray-900 mb-3">
                  Missing Keywords
                </h2>
                <div className="flex flex-wrap gap-2">
                  {results.missingKeywords.map((keyword, i) => (
                    <span
                      key={i}
                      className="px-3 py-1 bg-gray-100 text-gray-800 text-sm rounded-full border border-gray-200"
                    >
                      {keyword}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Sentence Suggestions */}
            {results.sentenceSuggestions.length > 0 && (
              <div className="p-6 bg-white rounded-lg border border-gray-200">
                <h2 className="text-lg font-semibold text-gray-900 mb-4">
                  Sentence Suggestions
                </h2>
                <div className="space-y-4">
                  {results.sentenceSuggestions.map((suggestion, i) => (
                    <div
                      key={i}
                      className="p-4 bg-gray-50 rounded-lg border border-gray-100"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-2">
                        <div>
                          <p className="text-xs font-medium text-gray-500 uppercase mb-1">
                            Current
                          </p>
                          <p className="text-sm text-gray-700">
                            {suggestion.original}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs font-medium text-blue-600 uppercase mb-1">
                            Suggested
                          </p>
                          <p className="text-sm text-gray-900">
                            {suggestion.suggested}
                          </p>
                        </div>
                      </div>
                      <p className="text-xs text-gray-500 italic">
                        {suggestion.reason}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Structural Recommendations */}
            {results.structuralRecommendations.length > 0 && (
              <div className="p-6 bg-white rounded-lg border border-gray-200">
                <h2 className="text-lg font-semibold text-gray-900 mb-3">
                  Structural Recommendations
                </h2>
                <ul className="space-y-3">
                  {results.structuralRecommendations.map((rec, i) => (
                    <li key={i} className="flex items-start gap-3">
                      {getPriorityBadge(rec.priority)}
                      <span className="text-sm text-gray-700">
                        {rec.recommendation}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Analyze Another */}
            <div className="text-center">
              <button
                onClick={handleReset}
                className="px-8 py-3 bg-gray-200 text-gray-800 font-medium rounded-lg hover:bg-gray-300 transition-colors"
              >
                Analyze Another
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
