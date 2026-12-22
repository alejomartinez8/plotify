import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createConfirmationToken,
  isValidConfirmationToken,
} from "./confirmation";

describe("confirmation token", () => {
  beforeEach(() => vi.stubEnv("NEXTAUTH_SECRET", "test-secret"));

  it("accepts only the same data, person and tool", () => {
    const data = { amount: 100 };
    const token = createConfirmationToken("create_expense:a@x.co", data);
    const check = (subject: string, value: unknown, candidate = token) =>
      isValidConfirmationToken(candidate, subject, value);

    expect(check("create_expense:a@x.co", { amount: 100 })).toBe(true);
    expect(check("create_expense:a@x.co", { amount: 200 })).toBe(false);
    expect(check("create_expense:b@x.co", data)).toBe(false);
    expect(check("create_contribution:a@x.co", data)).toBe(false);
    expect(check("create_expense:a@x.co", data, "invented")).toBe(false);
    expect(check("create_expense:a@x.co", data, "a.b")).toBe(false);
  });

  it("gives each preparation its own token", () => {
    expect(createConfirmationToken("s", {})).not.toBe(
      createConfirmationToken("s", {})
    );
  });

  it("refuses to sign without a secret", () => {
    vi.stubEnv("NEXTAUTH_SECRET", "");
    vi.stubEnv("AUTH_SECRET", "");
    expect(() => createConfirmationToken("s", {})).toThrow();
  });
});
