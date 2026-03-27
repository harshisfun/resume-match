/**
 * @jest-environment node
 */
import { middleware, rateLimitMap, MAX_REQUESTS } from "@/middleware";
import { NextRequest } from "next/server";

function makeRequest(path: string, ip: string = "127.0.0.1"): NextRequest {
  return new NextRequest(`http://localhost:3000${path}`, {
    method: "POST",
    headers: {
      "x-forwarded-for": ip,
      "Content-Type": "application/json",
    },
  });
}

describe("Rate limiting middleware", () => {
  beforeEach(() => {
    rateLimitMap.clear();
  });

  it("allows requests under the limit", () => {
    for (let i = 0; i < MAX_REQUESTS; i++) {
      const response = middleware(makeRequest("/api/analyze"));
      expect(response.status).not.toBe(429);
    }
  });

  it("returns 429 when limit is exceeded", () => {
    for (let i = 0; i < MAX_REQUESTS; i++) {
      middleware(makeRequest("/api/analyze"));
    }

    const response = middleware(makeRequest("/api/analyze"));
    expect(response.status).toBe(429);
  });

  it("does not rate limit non-API routes", () => {
    for (let i = 0; i < MAX_REQUESTS + 5; i++) {
      middleware(makeRequest("/api/analyze"));
    }

    const response = middleware(makeRequest("/"));
    expect(response.status).not.toBe(429);
  });

  it("tracks different IPs independently", () => {
    for (let i = 0; i < MAX_REQUESTS; i++) {
      middleware(makeRequest("/api/analyze", "1.1.1.1"));
    }

    const response = middleware(makeRequest("/api/analyze", "2.2.2.2"));
    expect(response.status).not.toBe(429);
  });

  it("resets after window expires", () => {
    for (let i = 0; i < MAX_REQUESTS; i++) {
      middleware(makeRequest("/api/analyze"));
    }

    // Simulate window expiry
    const entry = rateLimitMap.get("127.0.0.1");
    if (entry) {
      entry.resetAt = Date.now() - 1;
    }

    const response = middleware(makeRequest("/api/analyze"));
    expect(response.status).not.toBe(429);
  });
});
