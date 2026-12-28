import { describe, it, expect, vi } from "vitest";

const mockGetRoleForEmail = vi.fn();
vi.mock("@/lib/auth", () => ({
  getRoleForEmail: (...args: unknown[]) => mockGetRoleForEmail(...args),
}));

import {
  canRegister,
  canUseMcp,
  getGrantableScopes,
  getMcpRole,
  isMcpScopeSatisfied,
  parseScopes,
} from "./access";

const READ = "plotify:read";
const MANAGE = "plotify:manage";

describe("getMcpRole and canUseMcp", () => {
  it.each([
    ["admin", "admin"],
    ["treasurer", "treasurer"],
    ["owner", null],
    [null, null],
  ])("role %s -> %s", async (role, expected) => {
    mockGetRoleForEmail.mockResolvedValue(role);
    expect(await getMcpRole("person@example.com")).toBe(expected);
    expect(await canUseMcp("person@example.com")).toBe(expected !== null);
  });
});

describe("isMcpScopeSatisfied", () => {
  it("accepts tokens issued before the read scope existed", () => {
    expect(isMcpScopeSatisfied(READ, new Set([MANAGE]))).toBe(true);
  });

  it("does not let the read scope stand in for the manage scope", () => {
    expect(isMcpScopeSatisfied(READ, new Set([READ]))).toBe(true);
    expect(isMcpScopeSatisfied(MANAGE, new Set([READ]))).toBe(false);
    expect(isMcpScopeSatisfied(READ, new Set(["openid"]))).toBe(false);
  });
});

describe("canRegister", () => {
  it("needs both the admin role and the manage scope", () => {
    expect(canRegister("admin", [READ, MANAGE])).toBe(true);
    expect(canRegister("admin", [READ])).toBe(false);
    expect(canRegister("treasurer", [READ, MANAGE])).toBe(false);
  });
});

describe("getGrantableScopes", () => {
  const requested = ["openid", READ, MANAGE];

  it("leaves the manage scope out for the Treasurer", () => {
    expect(getGrantableScopes("treasurer", requested)).toEqual([
      "openid",
      READ,
    ]);
    expect(getGrantableScopes("admin", requested)).toEqual(requested);
  });
});

describe("parseScopes", () => {
  it("reads a space-separated list and ignores anything else", () => {
    expect(parseScopes(`openid  ${READ}`)).toEqual(["openid", READ]);
    expect(parseScopes(undefined)).toEqual([]);
    expect(parseScopes(["openid"])).toEqual([]);
  });
});
