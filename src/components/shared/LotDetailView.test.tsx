import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LotDetailView from "@/components/shared/LotDetailView";
import { Lot } from "@/types/lots.types";
import { Contribution } from "@/types/contributions.types";
import { translations } from "@/lib/translations";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/lib/actions/contribution-actions", () => ({
  deleteContributionAction: vi.fn(),
  createContributionAction: vi.fn(),
  updateContributionAction: vi.fn(),
}));

vi.mock("@/lib/actions/lot-actions", () => ({
  createLotAction: vi.fn(),
  updateLotAction: vi.fn(),
}));

vi.mock("@/lib/actions/third-party-receipt-actions", () => ({
  markReceiptSentAction: vi.fn(),
  attachSignedReceiptAction: vi.fn(),
}));

vi.mock("@/lib/actions/receiving-account-actions", () => ({
  getReceivingAccountsAction: vi.fn().mockResolvedValue([]),
}));

const t = translations.thirdPartyReceipt;

const lotBase: Lot = {
  id: "lot-1",
  lotNumber: "12",
  owner: "Ana",
  ownerEmail: null,
  whatsappPhone: null,
  initialWorksDebt: 0,
  stage: 1,
  maintenanceActiveFrom: null,
  payerName: "Luis Gómez",
};

const contributions: Contribution[] = [
  {
    id: 1,
    lotId: "lot-1",
    type: "maintenance",
    amount: 350000,
    date: "2026-12-01",
    description: "Cuota",
    approvalStatus: "approved",
    thirdPartyReceiptNumber: "RT-2026-007",
    thirdPartyReceiptStatus: "receipt_sent",
    signedReceiptFileUrl: null,
  },
  {
    id: 2,
    lotId: "lot-1",
    type: "maintenance",
    amount: 100000,
    date: "2025-05-01",
    description: "Cuota antigua",
    approvalStatus: "approved",
  },
];

function renderView(isAdmin: boolean) {
  const lot = { ...lotBase, contributions };
  return render(
    <LotDetailView
      lot={lot}
      contributions={contributions}
      allLots={[lotBase]}
      isAdmin={isAdmin}
    />
  );
}

describe("LotDetailView third-party receipts", () => {
  it("shows receipt number, status and actions to admins", () => {
    renderView(true);
    expect(screen.getByText("RT-2026-007")).toBeInTheDocument();
    expect(screen.getByText(t.statuses.receipt_sent)).toBeInTheDocument();
    // Only the contribution with a receipt number gets receipt actions
    expect(screen.getAllByLabelText(t.shareReceipt)).toHaveLength(1);
    expect(screen.getAllByLabelText(t.uploadSigned)).toHaveLength(1);
  });

  it("hides receipt actions from non-admins", () => {
    renderView(false);
    expect(screen.getByText("RT-2026-007")).toBeInTheDocument();
    expect(screen.queryByLabelText(t.shareReceipt)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(t.uploadSigned)).not.toBeInTheDocument();
  });
});

describe("LotDetailView lot editing", () => {
  it("lets admins open the lot form with its current third party", async () => {
    const user = userEvent.setup();
    renderView(true);
    await user.click(
      screen.getByRole("button", { name: translations.titles.editLot })
    );
    expect(screen.getByLabelText(translations.labels.owner)).toHaveValue("Ana");
    expect(screen.getByLabelText(t.payerName)).toHaveValue("Luis Gómez");
  });

  it("does not offer lot editing to non-admins", () => {
    renderView(false);
    expect(
      screen.queryByRole("button", { name: translations.titles.editLot })
    ).not.toBeInTheDocument();
  });
});
