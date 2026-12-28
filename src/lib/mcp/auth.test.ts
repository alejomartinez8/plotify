import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ getRoleForEmail: vi.fn() }));
vi.mock("@/lib/prisma", () => ({ default: {} }));

import { withoutProviderTokens } from "./auth";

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
