import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

vi.mock("@/lib/actions/receiving-account-actions", () => ({
  createReceivingAccountAction: vi.fn(),
  updateReceivingAccountAction: vi.fn(),
  deleteReceivingAccountAction: vi.fn(),
  setReceivingAccountActiveAction: vi.fn(),
}));

import ReceivingAccountManagement from "./ReceivingAccountManagement";
import { translations } from "@/lib/translations";
import { ReceivingAccountWithTotals } from "@/types/receiving-accounts.types";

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
});
