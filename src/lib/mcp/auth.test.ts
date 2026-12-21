import { describe, it, expect, vi } from "vitest";

const mockGetRoleForEmail = vi.fn();
vi.mock("@/lib/auth", () => ({
  getRoleForEmail: (...args: unknown[]) => mockGetRoleForEmail(...args),
}));
vi.mock("@/lib/prisma", () => ({ default: {} }));

import { canUseMcp, withoutProviderTokens } from "./auth";

describe("canUseMcp", () => {
  it.each([
    ["admin", true],
    ["treasurer", false],
    ["owner", false],
    [null, false],
  ])("role %s -> %s", async (role, expected) => {
    mockGetRoleForEmail.mockResolvedValue(role);
    expect(await canUseMcp("person@example.com")).toBe(expected);
  });
});

describe("withoutProviderTokens", () => {
  it("clears Google tokens and keeps the rest of the account", () => {
    expect(
      withoutProviderTokens({
        accountId: "123",
        accessToken: "access",
        refreshToken: "refresh",
        idToken: "id",
      })
    ).toEqual({
      accountId: "123",
      accessToken: null,
      refreshToken: null,
      idToken: null,
    });
  });
});
