import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { translations } from "@/lib/translations";

const mockSignIn = vi.fn();
vi.mock("@/lib/mcp/auth-client", () => ({
  signInWithPassword: (...args: unknown[]) => mockSignIn(...args),
}));

import { McpPasswordForm } from "./McpPasswordForm";

async function submit() {
  render(<McpPasswordForm />);
  await userEvent.type(
    screen.getByLabelText(translations.password.email),
    "ana@example.com"
  );
  await userEvent.type(
    screen.getByLabelText(translations.password.password),
    "secret password"
  );
  await userEvent.click(screen.getByRole("button"));
}

describe("McpPasswordForm", () => {
  beforeEach(() => mockSignIn.mockReset());

  it("sends the email and password", async () => {
    mockSignIn.mockResolvedValue({ error: null });
    await submit();
    expect(mockSignIn).toHaveBeenCalledWith(
      "ana@example.com",
      "secret password"
    );
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it.each([
    [{ status: 401, message: "Wrong" }, "Wrong"],
    [{ status: 500, message: "Boom" }, translations.mcp.requestError],
  ])("explains why it failed (%o)", async (error, expected) => {
    mockSignIn.mockResolvedValue({ error });
    await submit();
    expect(await screen.findByRole("alert")).toHaveTextContent(expected);
  });
});
