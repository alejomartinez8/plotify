import { describe, it, expect, afterEach, vi } from "vitest";

const mockCheckAdminAccess = vi.fn();
vi.mock("./helpers", () => ({
  checkAdminAccess: (...args: unknown[]) => mockCheckAdminAccess(...args),
}));

const mockCreate = vi.fn();
const mockUpdate = vi.fn();
const mockDelete = vi.fn();
const mockGetAll = vi.fn();
vi.mock("@/lib/database/receiving-accounts", () => ({
  createReceivingAccount: (...args: unknown[]) => mockCreate(...args),
  updateReceivingAccount: (...args: unknown[]) => mockUpdate(...args),
  deleteReceivingAccount: (...args: unknown[]) => mockDelete(...args),
  getReceivingAccounts: () => mockGetAll(),
}));

const mockRequireAdmin = vi.fn();
vi.mock("@/lib/auth", () => ({
  requireAdmin: () => mockRequireAdmin(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

import {
  createReceivingAccountAction,
  updateReceivingAccountAction,
  setReceivingAccountActiveAction,
  deleteReceivingAccountAction,
  getReceivingAccountsAction,
} from "./receiving-account-actions";
import { translations } from "@/lib/translations";

const t = translations.receivingAccounts;

function makeFormData(overrides: Record<string, string> = {}): FormData {
  const formData = new FormData();
  const values = {
    bankName: " Bancolombia ",
    accountType: "savings",
    accountLast4: "4321",
    holderName: "Sergio Quintero",
    holderDocType: "CC",
    holderDocNumber: "8.060.571",
    active: "on",
    ...overrides,
  };
  for (const [key, value] of Object.entries(values)) formData.set(key, value);
  return formData;
}

const initial = { message: null, errors: {} };

describe("receiving account actions", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("creates an account with normalized data", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockCreate.mockResolvedValue({ id: "acc-1" });

    const result = await createReceivingAccountAction(initial, makeFormData());

    expect(result.success).toBe(true);
    expect(mockCreate).toHaveBeenCalledWith({
      bankName: "Bancolombia",
      accountType: "savings",
      accountLast4: "4321",
      breBKeyType: null,
      breBKey: null,
      holderName: "Sergio Quintero",
      holderDocType: "CC",
      holderDocNumber: "8060571",
      active: true,
    });
  });

  it("requires the holder's name and a valid document", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);

    const result = await createReceivingAccountAction(
      initial,
      makeFormData({ holderName: "", holderDocNumber: "AB-1" })
    );

    expect(result.success).toBe(false);
    expect(result.errors?.holderName).toEqual([t.errors.holderNameRequired]);
    expect(result.errors?.holderDocNumber).toEqual([
      t.errors.holderDocNumberInvalid,
    ]);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("accepts a Bre-B key instead of the account digits", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockCreate.mockResolvedValue({ id: "acc-1" });

    const result = await createReceivingAccountAction(
      initial,
      makeFormData({
        accountLast4: "",
        breBKeyType: "phone",
        breBKey: "+57 300 123 4567",
      })
    );

    expect(result.success).toBe(true);
    expect(mockCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        accountLast4: null,
        breBKeyType: "phone",
        breBKey: "3001234567",
      })
    );
  });

  it("requires the account digits or a Bre-B key", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);

    const result = await createReceivingAccountAction(
      initial,
      makeFormData({ accountLast4: "", breBKeyType: "none", breBKey: "" })
    );

    expect(result.success).toBe(false);
    expect(result.errors?.accountLast4).toEqual([t.errors.last4OrKeyRequired]);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("validates the Bre-B key against its type", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);

    const result = await createReceivingAccountAction(
      initial,
      makeFormData({ breBKeyType: "alphanumeric", breBKey: "con espacio" })
    );

    expect(result.success).toBe(false);
    expect(result.errors?.breBKey).toEqual([t.errors.breBKeyInvalid]);
  });

  it("validates bank, type and last 4 digits", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);

    const result = await createReceivingAccountAction(
      initial,
      makeFormData({ bankName: "", accountType: "other", accountLast4: "12a" })
    );

    expect(result.success).toBe(false);
    expect(result.errors?.bankName).toEqual([t.errors.bankNameRequired]);
    expect(result.errors?.accountType).toEqual([t.errors.accountTypeRequired]);
    expect(result.errors?.accountLast4).toEqual([t.errors.accountLast4Invalid]);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("stores an unchecked active box as inactive on update", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockUpdate.mockResolvedValue({ id: "acc-1" });
    const formData = makeFormData({ id: "acc-1" });
    formData.delete("active");

    const result = await updateReceivingAccountAction(initial, formData);

    expect(result.success).toBe(true);
    expect(mockUpdate).toHaveBeenCalledWith(
      "acc-1",
      expect.objectContaining({ active: false })
    );
  });

  it("toggles the active flag", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockUpdate.mockResolvedValue({ id: "acc-1" });

    await setReceivingAccountActiveAction("acc-1", false);

    expect(mockUpdate).toHaveBeenCalledWith("acc-1", { active: false });
  });

  it("refuses to delete an account used by contributions", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockDelete.mockResolvedValue(false);

    const result = await deleteReceivingAccountAction("acc-1");

    expect(result).toEqual({ success: false, message: t.errors.inUse });
  });

  it("requires admin access", async () => {
    mockCheckAdminAccess.mockResolvedValue({
      success: false,
      message: "denied",
    });

    const result = await createReceivingAccountAction(initial, makeFormData());

    expect(result.success).toBe(false);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it("returns no accounts to non-admins", async () => {
    mockRequireAdmin.mockRejectedValue(new Error("forbidden"));

    expect(await getReceivingAccountsAction()).toEqual([]);
    expect(mockGetAll).not.toHaveBeenCalled();
  });
});
