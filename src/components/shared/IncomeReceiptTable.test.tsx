import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import IncomeReceiptTable from "@/components/shared/IncomeReceiptTable";
import { Contribution } from "@/types/contributions.types";
import { translations } from "@/lib/translations";

vi.mock("@/lib/actions/third-party-receipt-actions", () => ({
  markReceiptSentAction: vi.fn(),
  attachSignedReceiptAction: vi.fn(),
}));

const t = translations.thirdPartyReceipt;
const a = translations.actions;

const contribution: Contribution = {
  id: 7,
  lotId: "lot-1",
  type: "maintenance",
  amount: 60000,
  date: "2026-05-02",
  description: "Nota",
  approvalStatus: "pending",
  receiptFileUrl: "https://example.com/file",
  paymentReference: "TR41",
  thirdPartyReceiptNumber: "RT-2026-001",
  thirdPartyReceiptStatus: "registered",
};

function renderTable(
  props: Partial<React.ComponentProps<typeof IncomeReceiptTable>> = {},
  overrides: Partial<Contribution> = {}
) {
  render(
    <IncomeReceiptTable
      contributions={[{ ...contribution, ...overrides }]}
      lots={[]}
      incomeFilter="all"
      coverage={{ 7: { text: "Abr 2026", repeatsNote: false } }}
      {...props}
    />
  );
}
const openMenu = (user: ReturnType<typeof userEvent.setup>) =>
  user.click(screen.getByRole("button", { name: a.openMenu }));
const items = () =>
  screen.getAllByRole("menuitem").map((item) => item.textContent);

describe("IncomeReceiptTable", () => {
  it("shows covered quotas, note, proof and reference", () => {
    renderTable();
    expect(screen.getByText("Abr 2026")).toBeInTheDocument();
    expect(screen.getByText("Nota")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: a.viewReceipt })).toHaveAttribute(
      "href",
      "https://example.com/file"
    );
    expect(screen.getByText("TR41")).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: translations.labels.pending })
    ).toBeInTheDocument();
    // Owners have no actions
    expect(
      screen.queryByRole("button", { name: a.openMenu })
    ).not.toBeInTheDocument();
  });

  it("hides a note that only repeats the covered quotas", () => {
    renderTable({ coverage: { 7: { text: "Abr 2026", repeatsNote: true } } });
    expect(screen.getByText("Abr 2026")).toBeInTheDocument();
    expect(screen.queryByText("Nota")).not.toBeInTheDocument();
  });

  it("gives admins receipt, edit and delete actions", async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    renderTable({ isAdmin: true, onEdit });
    await openMenu(user);
    expect(items()).toEqual([
      t.shareReceipt,
      t.uploadSigned,
      a.viewHistory,
      a.edit,
      a.delete,
    ]);
    await user.click(screen.getByRole("menuitem", { name: a.edit }));
    expect(onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 7 }));
  });

  it("does not let admins delete an approved contribution", async () => {
    const user = userEvent.setup();
    renderTable({ isAdmin: true }, { approvalStatus: "approved" });
    await openMenu(user);
    expect(items()).not.toContain(a.delete);
  });

  it("gives treasurers only history and approval", async () => {
    const user = userEvent.setup();
    const onApprove = vi.fn();
    renderTable({ isTreasurer: true, onApprove });
    await openMenu(user);
    expect(items()).toEqual([a.viewHistory, a.approve]);
    await user.click(screen.getByRole("menuitem", { name: a.approve }));
    expect(onApprove).toHaveBeenCalled();
  });
});
