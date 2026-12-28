import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { translations } from "@/lib/translations";

const mockConsent = vi.fn();
vi.mock("@/lib/mcp/auth-client", () => ({
  mcpAuthClient: {
    oauth2: { consent: (...args: unknown[]) => mockConsent(...args) },
  },
}));

import { McpConsentActions } from "./McpConsentActions";

describe("McpConsentActions", () => {
  beforeEach(() => {
    mockConsent.mockReset().mockResolvedValue({ error: null });
  });

  it("grants only the scopes it was given", async () => {
    render(<McpConsentActions scopes={["openid", "plotify:read"]} />);
    await userEvent.click(
      screen.getByRole("button", { name: translations.mcp.allow })
    );
    expect(mockConsent).toHaveBeenCalledWith({
      accept: true,
      scope: "openid plotify:read",
    });
  });

  it("denies without granting any scope", async () => {
    render(<McpConsentActions scopes={["openid", "plotify:read"]} />);
    await userEvent.click(
      screen.getByRole("button", { name: translations.mcp.deny })
    );
    expect(mockConsent).toHaveBeenCalledWith({ accept: false });
  });

  it("shows an error and lets the person retry", async () => {
    mockConsent.mockResolvedValue({ error: { status: 400 } });
    render(<McpConsentActions scopes={["plotify:read"]} />);
    const allow = screen.getByRole("button", { name: translations.mcp.allow });
    await userEvent.click(allow);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      translations.mcp.requestError
    );
    expect(allow).toBeEnabled();
  });
});
