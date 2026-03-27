import { NextRequest, NextResponse } from "next/server";

// ─── In-memory rate limiter ─────────────────────────────
// Resets on cold start. Fine for personal use.
const WINDOW_MS = 60_000; // 1 minute
const MAX_REQUESTS = 5;

interface RateEntry {
  count: number;
  resetAt: number;
}

const rateLimitMap = new Map<string, RateEntry>();

function getRateLimitKey(request: NextRequest): string {
  // Use x-forwarded-for (Vercel sets this) or fall back to "unknown"
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() ?? "unknown";
}

export function middleware(request: NextRequest) {
  // Only rate limit the analyze endpoint
  if (!request.nextUrl.pathname.startsWith("/api/analyze")) {
    return NextResponse.next();
  }

  const key = getRateLimitKey(request);
  const now = Date.now();
  const entry = rateLimitMap.get(key);

  if (!entry || now > entry.resetAt) {
    // New window
    rateLimitMap.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return NextResponse.next();
  }

  if (entry.count >= MAX_REQUESTS) {
    return NextResponse.json(
      { error: "Too many requests, please wait a minute" },
      { status: 429 }
    );
  }

  entry.count++;
  return NextResponse.next();
}

export const config = {
  matcher: "/api/:path*",
};

// Exported for testing
export { rateLimitMap, WINDOW_MS, MAX_REQUESTS };
