import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("next-auth", () => ({
  default: () => ({ auth: vi.fn(), signIn: vi.fn(), signOut: vi.fn() }),
}));
const mockGetPasswordVersion = vi.fn();
vi.mock("@/lib/database/passwords", () => ({
  getPasswordVersion: (...args: unknown[]) => mockGetPasswordVersion(...args),
}));

import { authConfig } from "./auth";

// Only the fields the callback reads
const jwt = (params: object) =>
  authConfig.callbacks!.jwt!(params as never) as Promise<object | null>;

describe("jwt callback", () => {
  beforeEach(() => {
    mockGetPasswordVersion.mockReset();
  });

  it("remembers which password opened the session", async () => {
    const token = await jwt({
      token: { email: "ana@example.com" },
      account: { provider: "credentials" },
      user: { passwordVersion: "v1" },
    });
    expect(token).toMatchObject({ passwordVersion: "v1" });
  });

  it.each([
    ["v1", true],
    ["v2", false],
    [null, false],
  ])("with current version %s, session kept: %s", async (current, kept) => {
    mockGetPasswordVersion.mockResolvedValue(current);
    const token = await jwt({
      token: { email: "ana@example.com", passwordVersion: "v1" },
    });
    expect(token !== null).toBe(kept);
  });

  it("keeps the session when the database does not answer", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockGetPasswordVersion.mockRejectedValue(new Error("db down"));
    const token = { email: "ana@example.com", passwordVersion: "v1" };
    expect(await jwt({ token })).toBe(token);
  });

  it("does not look up passwords for Google sessions", async () => {
    const token = { email: "ana@example.com", accessToken: "google" };
    expect(await jwt({ token })).toBe(token);
    expect(mockGetPasswordVersion).not.toHaveBeenCalled();
  });
});
