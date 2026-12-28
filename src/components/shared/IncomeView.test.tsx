import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import IncomeView from "@/components/shared/IncomeView";
import { Contribution } from "@/types/contributions.types";
import { translations } from "@/lib/translations";

let query = "";
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(query),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock("@/components/shared/FilterSection", () => ({ default: () => null }));
vi.mock("@/components/shared/SummarySection", () => ({ default: () => null }));
vi.mock("@/components/modals/ContributionModal", () => ({
  default: () => null,
}));
vi.mock("@/lib/actions/export-actions", () => ({
  exportIncomesAction: vi.fn(),
}));
vi.mock("@/lib/actions/approval-actions", () => ({
  approveContributionAction: vi.fn(),
  unapproveContributionAction: vi.fn(),
}));
vi.mock("@/components/shared/IncomeReceiptTable", () => ({
  default: ({ contributions }: { contributions: Contribution[] }) => (
    <p>ids: {contributions.map((c) => c.id).join(",")}</p>
  ),
}));

const t = translations.thirdPartyReceipt;
const base = {
  lotId: "lot-1",
  type: "works",
  amount: 100,
  date: "2026-05-02",
  description: "",
  approvalStatus: "pending",
} as const;
const contributions: Contribution[] = [
  { ...base, id: 1, paymentMethod: "transfer" },
  {
    ...base,
    id: 2,
    paymentMethod: "transfer",
    thirdPartyReceiptNumber: "RT-2026-001",
  },
  // Registered before receipts existed: nothing to complete
  { ...base, id: 3 },
];

describe("IncomeView pending third party", () => {
  beforeEach(() => {
    query = "";
  });

  it("tells the admin how many are pending and links to them", () => {
    render(<IncomeView contributions={contributions} lots={[]} isAdmin />);

    expect(screen.getByText(`${t.payerPendingCount(1)}.`)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: t.payerPendingShow })
    ).toHaveAttribute("href", "/income?payer=pending");
    expect(screen.getByText("ids: 1,2,3")).toBeInTheDocument();
  });

  it("lists only the pending ones when filtered", () => {
    query = "payer=pending";
    render(<IncomeView contributions={contributions} lots={[]} isAdmin />);

    expect(screen.getByText("ids: 1")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: t.payerPendingShowAll })
    ).toHaveAttribute("href", "/income");
  });

  it("does not show the notice to non-admins", () => {
    render(<IncomeView contributions={contributions} lots={[]} />);

    expect(
      screen.queryByText(`${t.payerPendingCount(1)}.`)
    ).not.toBeInTheDocument();
  });
});
