import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";

const mockCheckAdminAccess = vi.fn();
vi.mock("./helpers", () => ({
  checkAdminAccess: (...args: unknown[]) => mockCheckAdminAccess(...args),
}));

const mockCreateContribution = vi.fn();
const mockUpdateContribution = vi.fn();
const mockDeleteContribution = vi.fn();
const mockGetContributionById = vi.fn();
vi.mock("@/lib/database/contributions", () => ({
  createContribution: (...args: unknown[]) => mockCreateContribution(...args),
  updateContribution: (...args: unknown[]) => mockUpdateContribution(...args),
  deleteContribution: (...args: unknown[]) => mockDeleteContribution(...args),
  getContributionById: (...args: unknown[]) => mockGetContributionById(...args),
}));

const mockGetReceivingAccountById = vi.fn();
vi.mock("@/lib/database/receiving-accounts", () => ({
  getReceivingAccountById: (...args: unknown[]) =>
    mockGetReceivingAccountById(...args),
}));

const ACTIVE_ACCOUNT = {
  id: "acc-1",
  bankName: "Bancolombia",
  accountType: "savings",
  accountLast4: "4321",
  breBKeyType: "alphanumeric",
  breBKey: "@parcelajalisco",
  holderName: "Sergio Quintero",
  holderDocType: "CC",
  holderDocNumber: "8060571",
  active: true,
};

const mockEmailReceipt = vi.fn();
vi.mock("@/lib/services/receipt-email-service", () => ({
  emailReceipt: (...args: unknown[]) => mockEmailReceipt(...args),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

import {
  createContributionAction,
  updateContributionAction,
  deleteContributionAction,
} from "./contribution-actions";
import { translations } from "@/lib/translations";

const VALID_RECEIPT_FIELDS: Record<string, string> = {
  payerDocType: "CC",
  payerDocNumber: "8.060.571",
  payerName: "Jane Doe",
  payerAddress: "Lote 1",
  payerMunicipality: "Guarne",
  payerPhone: "",
  payerEmail: "",
  paymentMethod: "transfer",
  paymentReference: "M123",
  transferChannel: "bank_transfer",
  receivingAccountId: "acc-1",
  workLocation: "",
  workDescription: "",
};

function makeFormData(overrides: Record<string, string> = {}): FormData {
  const formData = new FormData();
  formData.set("lotId", overrides.lotId ?? "lot-1");
  formData.set("type", overrides.type ?? "maintenance");
  formData.set("amount", overrides.amount ?? "5000");
  formData.set("date", overrides.date ?? "2026-01-15");
  formData.set("description", overrides.description ?? "");
  formData.set("receiptNumber", overrides.receiptNumber ?? "");
  for (const [key, value] of Object.entries(VALID_RECEIPT_FIELDS)) {
    formData.set(key, value);
  }
  for (const [key, value] of Object.entries(overrides)) {
    formData.set(key, value);
  }
  return formData;
}

function makeExistingContribution(overrides: Record<string, unknown> = {}) {
  return {
    id: 1,
    lotId: "lot-1",
    type: "maintenance",
    amount: 5000,
    date: "2026-01-15",
    description: "",
    approvalStatus: "pending",
    ...overrides,
  };
}

describe("createContributionAction", () => {
  beforeEach(() => {
    mockGetReceivingAccountById.mockResolvedValue(ACTIVE_ACCOUNT);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("reports success when the contribution is created", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockCreateContribution.mockResolvedValue({ id: 1 });

    const result = await createContributionAction(
      { message: null, errors: {} },
      makeFormData()
    );

    expect(result.success).toBe(true);
    expect(mockCreateContribution).toHaveBeenCalledWith(
      expect.objectContaining({
        lotId: "lot-1",
        type: "maintenance",
        amount: 5000,
      }),
      expect.objectContaining({
        payerDocType: "CC",
        payerDocNumber: "8060571",
        paymentMethod: "transfer",
        receivingAccountId: "acc-1",
        transferChannel: "bank_transfer",
        receivingBank: "Bancolombia",
        accountLast4: "4321",
        receivingBreBKey: null,
        receivingHolderName: "Sergio Quintero",
        receivingHolderDocType: "CC",
        receivingHolderDocNumber: "8060571",
        payerEmail: null,
        workLocation: "Cra 145 #68-520, Parcela Jalisco",
      })
    );
  });

  it("requires the third-party receipt data on every new contribution", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);

    const result = await createContributionAction(
      { message: null, errors: {} },
      makeFormData({
        payerDocNumber: "",
        receivingAccountId: "",
      })
    );

    expect(result.success).toBe(false);
    expect(result.errors?.payerDocNumber).toBeDefined();
    expect(result.errors?.receivingAccountId).toBeDefined();
    expect(mockCreateContribution).not.toHaveBeenCalled();
  });

  it("creates a contribution whose third party is pending", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockCreateContribution.mockResolvedValue({ id: 1 });

    const result = await createContributionAction(
      { message: null, errors: {} },
      makeFormData({
        payerPending: "on",
        payerDocType: "",
        payerDocNumber: "",
        payerName: "",
        payerAddress: "",
        payerMunicipality: "",
      })
    );

    expect(result.success).toBe(true);
    expect(mockCreateContribution).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        payerDocNumber: null,
        receivingAccountId: "acc-1",
      })
    );
  });

  it("rejects an inactive receiving account on new contributions", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockGetReceivingAccountById.mockResolvedValue({
      ...ACTIVE_ACCOUNT,
      active: false,
    });

    const result = await createContributionAction(
      { message: null, errors: {} },
      makeFormData()
    );

    expect(result.success).toBe(false);
    expect(result.errors?.receivingAccountId).toEqual([
      translations.thirdPartyReceipt.errors.receivingAccountInactive,
    ]);
    expect(mockCreateContribution).not.toHaveBeenCalled();
  });

  it("keeps only the holder for cash", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockCreateContribution.mockResolvedValue({ id: 1 });

    const result = await createContributionAction(
      { message: null, errors: {} },
      makeFormData({ paymentMethod: "cash" })
    );

    expect(result.success).toBe(true);
    expect(mockCreateContribution).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        receivingAccountId: "acc-1",
        transferChannel: null,
        receivingBank: null,
        accountLast4: null,
        receivingBreBKey: null,
        receivingHolderName: "Sergio Quintero",
        receivingHolderDocNumber: "8060571",
      })
    );
  });

  it("stores the Bre-B key for Bre-B transfers", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockCreateContribution.mockResolvedValue({ id: 1 });

    const result = await createContributionAction(
      { message: null, errors: {} },
      makeFormData({ transferChannel: "bre_b" })
    );

    expect(result.success).toBe(true);
    expect(mockCreateContribution).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        transferChannel: "bre_b",
        accountLast4: null,
        receivingBreBKey: "@parcelajalisco",
      })
    );
  });

  it("rejects Bre-B when the account has no key", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockGetReceivingAccountById.mockResolvedValue({
      ...ACTIVE_ACCOUNT,
      breBKeyType: null,
      breBKey: null,
    });

    const result = await createContributionAction(
      { message: null, errors: {} },
      makeFormData({ transferChannel: "bre_b" })
    );

    expect(result.success).toBe(false);
    expect(result.errors?.transferChannel).toEqual([
      translations.thirdPartyReceipt.errors.accountWithoutBreBKey,
    ]);
    expect(mockCreateContribution).not.toHaveBeenCalled();
  });

  it("does not cap the amount (that control is manual)", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockCreateContribution.mockResolvedValue({ id: 1 });

    const result = await createContributionAction(
      { message: null, errors: {} },
      makeFormData({ amount: "950000000" })
    );

    expect(result.success).toBe(true);
  });

  it("does not create when admin access is denied", async () => {
    mockCheckAdminAccess.mockResolvedValue({
      success: false,
      message: "Admin access required to create contributions",
    });

    const result = await createContributionAction(
      { message: null, errors: {} },
      makeFormData()
    );

    expect(result.success).toBe(false);
    expect(mockCreateContribution).not.toHaveBeenCalled();
  });

  it("rejects invalid data before hitting the database", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);

    const result = await createContributionAction(
      { message: null, errors: {} },
      makeFormData({ type: "invalid-type" })
    );

    expect(result.success).toBe(false);
    expect(result.errors?.type).toBeDefined();
    expect(mockCreateContribution).not.toHaveBeenCalled();
  });

  it("reports a database error when creation returns null", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockCreateContribution.mockResolvedValue(null);

    const result = await createContributionAction(
      { message: null, errors: {} },
      makeFormData()
    );

    expect(result.success).toBe(false);
  });

  it("reports a database error when creation throws", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockCreateContribution.mockRejectedValue(new Error("connection refused"));

    const result = await createContributionAction(
      { message: null, errors: {} },
      makeFormData()
    );

    expect(result.success).toBe(false);
    expect(result.message).toContain(translations.errors.database);
  });
});

describe("updateContributionAction", () => {
  beforeEach(() => {
    mockGetReceivingAccountById.mockResolvedValue(ACTIVE_ACCOUNT);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("keeps a deactivated account the contribution already uses", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockGetReceivingAccountById.mockResolvedValue({
      ...ACTIVE_ACCOUNT,
      active: false,
    });
    mockGetContributionById.mockResolvedValue(
      makeExistingContribution({
        thirdPartyReceiptNumber: "RT-2026-001",
        receivingAccountId: "acc-1",
      })
    );
    mockUpdateContribution.mockResolvedValue({ id: 1 });

    const result = await updateContributionAction(
      { message: null, errors: {} },
      makeFormData({ id: "1" })
    );

    expect(result.success).toBe(true);
    expect(mockUpdateContribution).toHaveBeenCalledWith(
      1,
      expect.any(Object),
      expect.objectContaining({
        receivingAccountId: "acc-1",
        receivingBank: "Bancolombia",
      })
    );
  });

  it("rejects switching to a deactivated account", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockGetReceivingAccountById.mockResolvedValue({
      ...ACTIVE_ACCOUNT,
      id: "acc-2",
      active: false,
    });
    mockGetContributionById.mockResolvedValue(
      makeExistingContribution({
        thirdPartyReceiptNumber: "RT-2026-001",
        receivingAccountId: "acc-1",
      })
    );

    const result = await updateContributionAction(
      { message: null, errors: {} },
      makeFormData({ id: "1", receivingAccountId: "acc-2" })
    );

    expect(result.success).toBe(false);
    expect(result.errors?.receivingAccountId).toBeDefined();
    expect(mockUpdateContribution).not.toHaveBeenCalled();
  });

  it("reports success when the contribution is updated", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockGetContributionById.mockResolvedValue(makeExistingContribution());
    mockUpdateContribution.mockResolvedValue({ id: 1 });

    const result = await updateContributionAction(
      { message: null, errors: {} },
      makeFormData({ id: "1" })
    );

    expect(result.success).toBe(true);
  });

  it("blocks changing amount/type/date on an approved contribution", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockGetContributionById.mockResolvedValue(
      makeExistingContribution({ approvalStatus: "approved" })
    );

    const result = await updateContributionAction(
      { message: null, errors: {} },
      makeFormData({ id: "1", amount: "9999" })
    );

    expect(result.success).toBe(false);
    expect(result.message).toBe(translations.errors.cannotEditApprovedField);
    expect(mockUpdateContribution).not.toHaveBeenCalled();
  });

  it("allows editing description on an approved contribution", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockGetContributionById.mockResolvedValue(
      makeExistingContribution({ approvalStatus: "approved" })
    );
    mockUpdateContribution.mockResolvedValue({ id: 1 });

    const result = await updateContributionAction(
      { message: null, errors: {} },
      makeFormData({ id: "1", description: "updated note" })
    );

    expect(result.success).toBe(true);
    expect(mockUpdateContribution).toHaveBeenCalled();
  });

  it("lets older contributions without receipt be edited without it", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockGetContributionById.mockResolvedValue(makeExistingContribution());
    mockUpdateContribution.mockResolvedValue({ id: 1 });

    const formData = makeFormData({ id: "1" });
    for (const key of Object.keys(VALID_RECEIPT_FIELDS)) formData.delete(key);

    const result = await updateContributionAction(
      { message: null, errors: {} },
      formData
    );

    expect(result.success).toBe(true);
    expect(mockUpdateContribution).toHaveBeenCalledWith(
      1,
      expect.any(Object),
      undefined
    );
  });

  it("requires receipt data once the contribution has a receipt number", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockGetContributionById.mockResolvedValue(
      makeExistingContribution({ thirdPartyReceiptNumber: "RT-2026-001" })
    );

    const result = await updateContributionAction(
      { message: null, errors: {} },
      makeFormData({ id: "1", payerName: "" })
    );

    expect(result.success).toBe(false);
    expect(result.errors?.payerName).toBeDefined();
    expect(mockUpdateContribution).not.toHaveBeenCalled();
  });

  it("does not let a numbered receipt go back to a pending third party", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockGetContributionById.mockResolvedValue(
      makeExistingContribution({ thirdPartyReceiptNumber: "RT-2026-001" })
    );

    const result = await updateContributionAction(
      { message: null, errors: {} },
      makeFormData({ id: "1", payerPending: "on", payerName: "" })
    );

    expect(result.success).toBe(false);
    expect(result.errors?.payerName).toBeDefined();
    expect(mockUpdateContribution).not.toHaveBeenCalled();
  });

  it("completes the pending third party of an approved contribution", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockGetContributionById.mockResolvedValue(
      makeExistingContribution({
        approvalStatus: "approved",
        paymentMethod: "transfer",
        thirdPartyReceiptNumber: null,
      })
    );
    mockUpdateContribution.mockResolvedValue({ id: 1 });

    const result = await updateContributionAction(
      { message: null, errors: {} },
      makeFormData({ id: "1" })
    );

    expect(result.success).toBe(true);
    expect(mockUpdateContribution).toHaveBeenCalledWith(
      1,
      expect.anything(),
      expect.objectContaining({ payerDocNumber: "8060571" })
    );
  });

  it("reports failure when the contribution does not exist", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockGetContributionById.mockResolvedValue(null);

    const result = await updateContributionAction(
      { message: null, errors: {} },
      makeFormData({ id: "1" })
    );

    expect(result.success).toBe(false);
    expect(mockUpdateContribution).not.toHaveBeenCalled();
  });
});

describe("deleteContributionAction", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("deletes when the contribution is not approved", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockGetContributionById.mockResolvedValue(makeExistingContribution());
    mockDeleteContribution.mockResolvedValue(true);

    const result = await deleteContributionAction(1);

    expect(result.success).toBe(true);
  });

  it("refuses to delete an approved contribution", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockGetContributionById.mockResolvedValue(
      makeExistingContribution({ approvalStatus: "approved" })
    );

    const result = await deleteContributionAction(1);

    expect(result.success).toBe(false);
    expect(result.message).toBe(translations.errors.cannotDeleteApproved);
    expect(mockDeleteContribution).not.toHaveBeenCalled();
  });
});

describe("receipt emails", () => {
  const NUMBERED = { id: 1, thirdPartyReceiptNumber: "RT-2026-001" };
  const state = { message: null, errors: {} };

  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckAdminAccess.mockResolvedValue(null);
    mockGetReceivingAccountById.mockResolvedValue(ACTIVE_ACCOUNT);
    mockEmailReceipt.mockResolvedValue("sent");
    mockCreateContribution.mockResolvedValue(NUMBERED);
    mockUpdateContribution.mockResolvedValue(NUMBERED);
  });

  it("emails the receipt of a new contribution", async () => {
    const result = await createContributionAction(state, makeFormData());
    expect(mockEmailReceipt).toHaveBeenCalledWith(1);
    expect(result.warning).toBeUndefined();
  });

  it("emails nothing while the third party is pending", async () => {
    mockCreateContribution.mockResolvedValue({ id: 1 });
    await createContributionAction(state, makeFormData({ payerPending: "on" }));
    expect(mockEmailReceipt).not.toHaveBeenCalled();
  });

  it("keeps the contribution saved and warns when the email fails", async () => {
    mockEmailReceipt.mockResolvedValue("failed");
    const result = await createContributionAction(state, makeFormData());
    expect(result.success).toBe(true);
    expect(result.warning).toBe(
      translations.thirdPartyReceipt.receiptEmail.failed
    );
  });

  it("emails the receipt when an edit completes the pending payer", async () => {
    mockGetContributionById.mockResolvedValue(
      makeExistingContribution({ paymentMethod: "transfer" })
    );
    await updateContributionAction(state, makeFormData({ id: "1" }));
    expect(mockEmailReceipt).toHaveBeenCalledWith(1);
  });

  it.each([
    [
      "already had a receipt",
      { paymentMethod: "transfer", thirdPartyReceiptNumber: "RT-2026-001" },
    ],
    ["is from before receipts existed", {}],
  ])("emails nothing when the edited contribution %s", async (_, existing) => {
    mockGetContributionById.mockResolvedValue(
      makeExistingContribution(existing)
    );
    const result = await updateContributionAction(
      state,
      makeFormData({ id: "1" })
    );
    expect(result.success).toBe(true);
    expect(mockEmailReceipt).not.toHaveBeenCalled();
  });
});
