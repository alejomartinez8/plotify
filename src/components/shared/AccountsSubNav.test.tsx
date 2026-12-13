import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import AccountsSubNav from "@/components/shared/AccountsSubNav";
import { translations } from "@/lib/translations";

vi.mock("next/navigation", () => ({
  usePathname: () => "/accounts/receipts",
}));

describe("AccountsSubNav", () => {
  it("links accounts and DIAN receipts, marking the current one", () => {
    render(<AccountsSubNav />);

    const accounts = screen.getByRole("link", {
      name: translations.receivingAccounts.tab,
    });
    const receipts = screen.getByRole("link", {
      name: translations.thirdPartyReceipt.navTitle,
    });
    expect(accounts).toHaveAttribute("href", "/accounts");
    expect(receipts).toHaveAttribute("href", "/accounts/receipts");
    expect(receipts).toHaveAttribute("aria-current", "page");
    expect(accounts).not.toHaveAttribute("aria-current");
  });
});
