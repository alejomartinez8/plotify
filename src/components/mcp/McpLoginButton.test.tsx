import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { translations } from "@/lib/translations";

const mockSocial = vi.fn();
vi.mock("@/lib/mcp/auth-client", () => ({
  mcpAuthClient: {
    signIn: { social: (...args: unknown[]) => mockSocial(...args) },
  },
}));

import { McpLoginButton } from "./McpLoginButton";

describe("McpLoginButton", () => {
  beforeEach(() => mockSocial.mockReset());

  it("starts Google sign-in and returns errors to the MCP login page", async () => {
    mockSocial.mockResolvedValue({ error: null });
    render(<McpLoginButton />);
    await userEvent.click(screen.getByRole("button"));
    expect(mockSocial).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "google",
        errorCallbackURL: "/mcp/login",
      })
    );
  });

  it("shows an error when sign-in cannot start", async () => {
    mockSocial.mockResolvedValue({ error: { status: 500 } });
    render(<McpLoginButton />);
    await userEvent.click(screen.getByRole("button"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      translations.mcp.requestError
    );
  });
});
