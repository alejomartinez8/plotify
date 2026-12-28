import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { translations } from "@/lib/translations";

const mockAction = vi.fn();
vi.mock("@/lib/actions/password-actions", () => ({
  setPasswordWithLinkAction: (...args: unknown[]) => mockAction(...args),
}));

import { SetPasswordFromLink } from "./SetPasswordFromLink";

const t = translations.password;

describe("SetPasswordFromLink", () => {
  afterEach(() => {
    window.location.hash = "";
  });

  it("says the link is not valid when it has no token", () => {
    render(<SetPasswordFromLink />);
    expect(screen.getByRole("alert")).toHaveTextContent(t.linkInvalid);
  });

  it("sends the token and then offers to sign in", async () => {
    window.location.hash = "#abc123";
    mockAction.mockResolvedValue({ success: true, message: t.saved });
    render(<SetPasswordFromLink />);

    await userEvent.type(screen.getByLabelText(t.newPassword), "long password");
    await userEvent.type(
      screen.getByLabelText(t.confirmPassword),
      "long password"
    );
    await userEvent.click(screen.getByRole("button", { name: t.save }));

    const login = await screen.findByRole("link", { name: t.goToLogin });
    expect(login).toHaveAttribute("href", "/login");
    expect(mockAction.mock.lastCall![1].get("token")).toBe("abc123");
  });
});
