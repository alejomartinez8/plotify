import { describe, it, expect, vi, beforeEach } from "vitest";

const { AuthError, mocks } = vi.hoisted(() => ({
  AuthError: class extends Error {
    type = "CredentialsSignin";
  },
  mocks: {
    auth: vi.fn(),
    signIn: vi.fn(),
    redirect: vi.fn(),
    getPasswordVersion: vi.fn(),
    setPassword: vi.fn(),
    setPasswordWithLink: vi.fn(),
    verifyPasswordLogin: vi.fn(),
  },
}));
vi.mock("next-auth", () => ({ AuthError }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/auth", () => ({ auth: mocks.auth, signIn: mocks.signIn }));
vi.mock("@/lib/database/passwords", () => mocks);

import { translations } from "@/lib/translations";
import {
  changePasswordAction,
  passwordLoginAction,
  setPasswordWithLinkAction,
} from "./password-actions";

function form(values: Record<string, string>) {
  const formData = new FormData();
  Object.entries(values).forEach(([key, value]) => formData.set(key, value));
  return formData;
}

const NEW = "a long new password";
const newPassword = { password: NEW, confirmPassword: NEW };

beforeEach(() => {
  vi.resetAllMocks();
  mocks.auth.mockResolvedValue({ user: { email: "ana@example.com" } });
});

describe("passwordLoginAction", () => {
  it("answers a wrong password with one message for every case", async () => {
    mocks.signIn.mockRejectedValue(new AuthError());
    const state = await passwordLoginAction({}, form({ email: "a@x.com" }));
    expect(state).toEqual({
      success: false,
      message: translations.password.invalidLogin,
    });
  });

  it("lets the redirect of a successful sign-in through", async () => {
    const redirect = new Error("NEXT_REDIRECT");
    mocks.signIn.mockRejectedValue(redirect);
    await expect(passwordLoginAction({}, form({}))).rejects.toBe(redirect);
  });
});

describe("changePasswordAction", () => {
  it("creates the first password without asking for a current one", async () => {
    mocks.getPasswordVersion.mockResolvedValue(null);
    await changePasswordAction({}, form(newPassword));
    expect(mocks.redirect).toHaveBeenCalledWith("/account/password?saved=1");
    expect(mocks.setPassword).toHaveBeenCalledWith("ana@example.com", NEW);
    // The Google session keeps its access to Drive
    expect(mocks.signIn).not.toHaveBeenCalled();
  });

  it("requires the current password when there is one", async () => {
    mocks.getPasswordVersion.mockResolvedValue("v1");
    mocks.verifyPasswordLogin.mockResolvedValue(null);
    const state = await changePasswordAction({}, form(newPassword));
    expect(state.errors?.currentPassword).toBeDefined();
    expect(mocks.setPassword).not.toHaveBeenCalled();
  });

  it("renews a session that was opened with the old password", async () => {
    mocks.auth.mockResolvedValue({
      user: { email: "ana@example.com" },
      signedInWithPassword: true,
    });
    mocks.getPasswordVersion.mockResolvedValue("v1");
    mocks.verifyPasswordLogin.mockResolvedValue({ email: "ana@example.com" });
    await changePasswordAction({}, form(newPassword));
    expect(mocks.signIn).toHaveBeenCalledWith("credentials", {
      email: "ana@example.com",
      password: NEW,
      redirect: false,
    });
  });

  it("rejects people who are not signed in", async () => {
    mocks.auth.mockResolvedValue(null);
    const state = await changePasswordAction({}, form(newPassword));
    expect(state.success).toBe(false);
    expect(mocks.setPassword).not.toHaveBeenCalled();
  });
});

describe("setPasswordWithLinkAction", () => {
  it.each([
    [{ password: "short", confirmPassword: "short" }, "password"],
    [{ password: NEW, confirmPassword: "other" }, "confirmPassword"],
  ] as const)("validates the new password (%o)", async (values, field) => {
    const state = await setPasswordWithLinkAction({}, form(values));
    expect(state.errors?.[field]).toBeDefined();
    expect(mocks.setPasswordWithLink).not.toHaveBeenCalled();
  });

  it("reports an invalid link", async () => {
    mocks.setPasswordWithLink.mockResolvedValue(false);
    const state = await setPasswordWithLinkAction(
      {},
      form({ ...newPassword, token: "t" })
    );
    expect(state.message).toBe(translations.password.linkInvalid);
  });
});
