import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockAuth = vi.fn();
vi.mock("@/lib/auth", () => ({ auth: () => mockAuth() }));

import middleware from "./middleware";

const visit = (path: string) =>
  middleware(new NextRequest(`http://localhost:3000${path}`));

describe("middleware", () => {
  beforeEach(() => {
    mockAuth.mockResolvedValue(null);
  });

  it.each([
    "/login",
    "/set-password",
    "/api/mcp",
    "/api/mcp-auth/oauth2/token",
    "/mcp/consent",
    "/.well-known/oauth-protected-resource/api/mcp",
  ])("lets %s through without a web session", async (path) => {
    const response = await visit(path);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("X-Frame-Options")).toBe("DENY");
  });

  it.each([
    "/",
    "/income",
    "/account/password",
    "/api/upload",
    "/api/mcp-other",
    "/mcpx",
  ])("redirects %s to login without a web session", async (path) => {
    const response = await visit(path);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/login"
    );
  });
});
