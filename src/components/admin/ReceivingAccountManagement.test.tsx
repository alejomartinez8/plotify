import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";

vi.mock("@/components/shared/ReceiptActions", () => ({
  default: () => null,
}));

vi.mock("@/lib/actions/receiving-account-actions", () => ({
  createReceivingAccountAction: vi.fn(),
  updateReceivingAccountAction: vi.fn(),
  deleteReceivingAccountAction: vi.fn(),
  setReceivingAccountActiveAction: vi.fn(),
}));

import ReceivingAccountManagement from "./ReceivingAccountManagement";
import { translations } from "@/lib/translations";
import { ReceivingAccountWithTotals } from "@/types/receiving-accounts.types";
import type { ContributionWithLot } from "@/lib/database/contributions";

const account: ReceivingAccountWithTotals = {
  id: "acc-1",
  bankName: "Nubank",
  accountType: "savings",
  accountLast4: null,
  breBKeyType: "alphanumeric",
  breBKey: "@SQT571",
  holderName: "SERGIO ALEJANDRO QUINTERO TOBÓN",
  holderDocType: "CC",
  holderDocNumber: "8060571",
  active: true,
  totalReceived: 250000,
  contributionsCount: 1,
};

describe("ReceivingAccountManagement", () => {
  it("shows the account details, total and actions in one row", () => {
    render(<ReceivingAccountManagement accounts={[account]} />);

    const row = screen.getByText("Nubank").closest("div.flex-col");
    expect(row).not.toBeNull();
    const scope = within(row as HTMLElement);
    expect(scope.getByText("@SQT571")).toBeInTheDocument();
    expect(
      scope.getByText("SERGIO ALEJANDRO QUINTERO TOBÓN · C.C. 8.060.571")
    ).toBeInTheDocument();
    expect(
      scope.getByLabelText(translations.receivingAccounts.deactivate)
    ).toBeInTheDocument();
    expect(scope.getByLabelText(translations.actions.edit)).toBeInTheDocument();
    expect(
      scope.getByLabelText(translations.actions.delete)
    ).toBeInTheDocument();
  });

  it("expands an account to list its receipts", () => {
    const receipt = {
      id: 7,
      date: "2026-03-01",
      amount: 350000,
      payerName: "Ana",
      thirdPartyReceiptNumber: "RT-2026-007",
      thirdPartyReceiptStatus: "signed",
      lot: { id: "lot-1", lotNumber: "E2-1", owner: "Ana" },
    } as unknown as ContributionWithLot;
    render(
      <ReceivingAccountManagement
        accounts={[account]}
        receiptsByAccount={{ "acc-1": [receipt] }}
      />
    );

    expect(screen.queryByText("RT-2026-007")).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", {
        name: new RegExp(translations.receivingAccounts.showReceipts),
      })
    );

    expect(screen.getByText("RT-2026-007")).toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: translations.receivingAccounts.viewInReceipts,
      })
    ).toHaveAttribute("href", "/accounts/receipts?account=acc-1");
  });
});
