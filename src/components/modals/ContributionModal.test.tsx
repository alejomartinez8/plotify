import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ContributionModal from "@/components/modals/ContributionModal";
import { Lot } from "@/types/lots.types";
import {
  createContributionAction,
  ContributionState,
} from "@/lib/actions/contribution-actions";
import { translations } from "@/lib/translations";
import { Contribution } from "@/types/contributions.types";

const t = translations.thirdPartyReceipt;

vi.mock("@/lib/actions/contribution-actions", () => ({
  createContributionAction: vi.fn(),
  updateContributionAction: vi.fn(),
}));

vi.mock("@/lib/actions/receiving-account-actions", () => ({
  getReceivingAccountsAction: vi.fn().mockResolvedValue([
    {
      id: "acc-1",
      bankName: "Bancolombia",
      accountType: "savings",
      accountLast4: "4321",
      holderName: null,
      active: true,
    },
    {
      id: "acc-old",
      bankName: "Banco Viejo",
      accountType: "checking",
      accountLast4: "0000",
      holderName: null,
      active: false,
    },
  ]),
}));

const lots: Lot[] = [
  {
    id: "lot-1",
    lotNumber: "A1",
    owner: "Jane Doe",
    ownerEmail: null,
    whatsappPhone: null,
    initialWorksDebt: 0,
    stage: 1,
    maintenanceActiveFrom: null,
    payerDocType: "CC",
    payerDocNumber: "1037654321",
    payerName: "Jane Doe",
    payerAddress: "Lote A1",
    payerMunicipality: "Guarne",
    payerPhone: null,
    payerEmail: null,
  },
];

async function fillRequiredFields(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(translations.labels.amount), "100");
  await user.type(
    screen.getByLabelText(translations.labels.date),
    "2026-01-01"
  );
  // The only active account is preselected once the accounts load
  await waitFor(() => {
    expect(
      screen.getByLabelText(translations.thirdPartyReceipt.receivingAccount)
    ).toHaveTextContent("Bancolombia");
  });
}

describe("ContributionModal", () => {
  beforeEach(() => {
    vi.mocked(createContributionAction).mockReset();
    vi.mocked(createContributionAction).mockResolvedValue({
      message: "Created successfully.",
      success: true,
      errors: {},
    } satisfies ContributionState);
  });

  it("only submits once when the save button is double-clicked", async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    render(
      <ContributionModal
        onClose={vi.fn()}
        onSuccess={onSuccess}
        lots={lots}
        defaultLotId="lot-1"
      />
    );

    await fillRequiredFields(user);

    const submitButton = screen.getByRole("button", {
      name: translations.actions.save,
    });

    await user.dblClick(submitButton);

    await waitFor(() => {
      expect(createContributionAction).toHaveBeenCalledTimes(1);
    });
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it("closes and shows the warning when the receipt email failed", async () => {
    vi.mocked(createContributionAction).mockResolvedValue({
      success: true,
      warning: t.receiptEmail.failed,
    });
    const alert = vi.spyOn(window, "alert").mockImplementation(() => {});
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <ContributionModal
        onClose={onClose}
        onSuccess={vi.fn()}
        lots={lots}
        defaultLotId="lot-1"
      />
    );

    await fillRequiredFields(user);
    await user.click(
      screen.getByRole("button", { name: translations.actions.save })
    );

    await waitFor(() =>
      expect(alert).toHaveBeenCalledWith(t.receiptEmail.failed)
    );
    expect(onClose).toHaveBeenCalled();
    alert.mockRestore();
  });

  it("prefills the third-party data from the selected lot", async () => {
    const user = userEvent.setup();
    render(
      <ContributionModal
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        lots={lots}
        defaultLotId="lot-1"
      />
    );

    expect(
      screen.getByLabelText(translations.thirdPartyReceipt.docNumber)
    ).toHaveValue("1037654321");
    expect(
      screen.getByLabelText(translations.thirdPartyReceipt.municipality)
    ).toHaveValue("Guarne");

    await fillRequiredFields(user);
    await user.click(
      screen.getByRole("button", { name: translations.actions.save })
    );

    await waitFor(() => {
      expect(createContributionAction).toHaveBeenCalledTimes(1);
    });
    const formData = vi.mocked(createContributionAction).mock
      .calls[0][1] as FormData;
    expect(formData.get("payerDocType")).toBe("CC");
    expect(formData.get("paymentMethod")).toBe("transfer");
    expect(formData.get("receivingAccountId")).toBe("acc-1");
  });

  it("shows the processing state while the submission is in flight", async () => {
    let resolveAction: (value: ContributionState) => void;
    vi.mocked(createContributionAction).mockReturnValue(
      new Promise((resolve) => {
        resolveAction = resolve;
      })
    );

    const user = userEvent.setup();
    render(
      <ContributionModal
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        lots={lots}
        defaultLotId="lot-1"
      />
    );

    await fillRequiredFields(user);

    await user.click(
      screen.getByRole("button", { name: translations.actions.save })
    );

    expect(
      await screen.findByRole("button", {
        name: translations.status.processing,
      })
    ).toBeDisabled();

    resolveAction!({
      message: "Created successfully.",
      success: true,
      errors: {},
    });
  });

  it("stays open with the error and the typed data when it is not saved", async () => {
    const error = translations.thirdPartyReceipt.errors.accountWithoutNumber;
    vi.mocked(createContributionAction).mockResolvedValueOnce({
      message: "Validation failed",
      success: false,
      errors: { transferChannel: [error] },
    });
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    const onClose = vi.fn();
    render(
      <ContributionModal
        onClose={onClose}
        onSuccess={onSuccess}
        lots={lots}
        defaultLotId="lot-1"
      />
    );

    await fillRequiredFields(user);
    await user.click(
      screen.getByRole("button", { name: translations.actions.save })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(error);
    expect(onSuccess).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText(translations.labels.amount)).toHaveValue(100);
    expect(screen.getByLabelText(translations.labels.date)).toHaveValue(
      "2026-01-01"
    );

    // The same form can be fixed and sent again, without a file
    await user.click(
      screen.getByRole("button", { name: translations.actions.save })
    );
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    expect(createContributionAction).toHaveBeenCalledTimes(2);
    const formData = vi.mocked(createContributionAction).mock
      .calls[1][1] as FormData;
    expect(formData.get("amount")).toBe("100");
    expect(formData.get("receiptFileId")).toBeNull();
  });

  it("saves without the third party when it is left pending", async () => {
    const user = userEvent.setup();
    render(
      <ContributionModal
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        lots={lots}
        defaultLotId="lot-1"
      />
    );

    await fillRequiredFields(user);
    await user.click(screen.getByLabelText(t.payerPendingOption));
    expect(screen.queryByLabelText(t.docNumber)).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: translations.actions.save })
    );

    await waitFor(() => {
      expect(createContributionAction).toHaveBeenCalledTimes(1);
    });
    const formData = vi.mocked(createContributionAction).mock
      .calls[0][1] as FormData;
    expect(formData.get("payerPending")).toBe("on");
    expect(formData.get("payerDocNumber")).toBeNull();
  });

  const existing: Contribution = {
    id: 7,
    lotId: "lot-1",
    type: "works",
    amount: 100,
    date: "2026-01-01",
    description: "",
    approvalStatus: "pending",
    paymentMethod: "transfer",
    receivingAccountId: "acc-1",
  };

  it("opens a pending contribution without assuming the lot payer", async () => {
    const user = userEvent.setup();
    render(
      <ContributionModal
        contribution={existing}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        lots={lots}
      />
    );

    expect(screen.getByLabelText(t.payerPendingOption)).toBeChecked();
    expect(screen.queryByLabelText(t.docNumber)).not.toBeInTheDocument();

    // Completing it offers the lot payer as a starting point
    await user.click(screen.getByLabelText(t.payerPendingOption));
    expect(screen.getByLabelText(t.docNumber)).toHaveValue("1037654321");
  });

  it("does not offer to leave it pending once the receipt has a number", () => {
    render(
      <ContributionModal
        contribution={{ ...existing, thirdPartyReceiptNumber: "RT-2026-001" }}
        onClose={vi.fn()}
        onSuccess={vi.fn()}
        lots={lots}
      />
    );

    expect(
      screen.queryByLabelText(t.payerPendingOption)
    ).not.toBeInTheDocument();
  });
});
