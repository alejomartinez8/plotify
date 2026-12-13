import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import Navigation from "@/components/shared/Navigation";

const { pathname } = vi.hoisted(() => ({ pathname: { current: "/" } }));

vi.mock("next/navigation", () => ({
  usePathname: () => pathname.current,
}));

function renderedHrefs() {
  return screen.getAllByRole("link").map((link) => link.getAttribute("href"));
}

describe("Navigation", () => {
  it("hides community-wide sections from owners", () => {
    render(<Navigation />);

    const hrefs = renderedHrefs();
    expect(hrefs).toEqual(["/", "/income", "/quotas"]);
  });

  it("shows expenses and other income to users with full access", () => {
    render(<Navigation showCommunityData />);

    const hrefs = renderedHrefs();
    expect(hrefs).toContain("/expenses");
    expect(hrefs).toContain("/other-income");
    expect(hrefs).not.toContain("/admin");
    expect(hrefs).not.toContain("/accounts");
  });

  it("shows the admin section to admins", () => {
    render(<Navigation isAdmin showCommunityData />);

    expect(renderedHrefs()).toContain("/admin");
    expect(renderedHrefs()).toContain("/accounts");
    // DIAN receipts are nested inside the accounts section
    expect(renderedHrefs()).not.toContain("/receipts");
  });

  it("keeps the accounts section highlighted on its receipts sub-page", () => {
    pathname.current = "/accounts/receipts";
    render(<Navigation isAdmin showCommunityData />);

    const accounts = screen
      .getAllByRole("link")
      .find((link) => link.getAttribute("href") === "/accounts");
    expect(accounts?.className).toContain("border-primary");
    pathname.current = "/";
  });
});
