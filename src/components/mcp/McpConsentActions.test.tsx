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

  it.each([
    [translations.mcp.allow, true],
    [translations.mcp.deny, false],
  ])("%s sends accept: %s", async (label, accept) => {
    render(<McpConsentActions />);
    await userEvent.click(screen.getByRole("button", { name: label }));
    expect(mockConsent).toHaveBeenCalledWith({ accept });
  });

  it("shows an error and lets the person retry", async () => {
    mockConsent.mockResolvedValue({ error: { status: 400 } });
    render(<McpConsentActions />);
    const allow = screen.getByRole("button", { name: translations.mcp.allow });
    await userEvent.click(allow);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      translations.mcp.requestError
    );
    expect(allow).toBeEnabled();
  });
});
