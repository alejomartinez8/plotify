import { describe, it, expect, afterEach, vi } from "vitest";

const mockCheckAdminAccess = vi.fn();
vi.mock("./helpers", () => ({
  checkAdminAccess: (...args: unknown[]) => mockCheckAdminAccess(...args),
}));

const mockMarkReceiptSent = vi.fn();
const mockAttachSignedReceipt = vi.fn();
const mockGetContributionById = vi.fn();
const mockGetContributionsWithReceipts = vi.fn();
vi.mock("@/lib/database/contributions", () => ({
  markReceiptSent: (...args: unknown[]) => mockMarkReceiptSent(...args),
  attachSignedReceipt: (...args: unknown[]) => mockAttachSignedReceipt(...args),
  getContributionById: (...args: unknown[]) => mockGetContributionById(...args),
  getContributionsWithReceipts: (...args: unknown[]) =>
    mockGetContributionsWithReceipts(...args),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import {
  markReceiptSentAction,
  attachSignedReceiptAction,
  exportReceiptsAction,
} from "./third-party-receipt-actions";
import { translations } from "@/lib/translations";

const signedFile = {
  id: 1,
  fileId: "drive-1",
  fileUrl: "https://drive.google.com/file/d/drive-1/view",
  fileName: "RT-2026-001-firmado.jpg",
};

afterEach(() => {
  vi.clearAllMocks();
});

describe("markReceiptSentAction", () => {
  it("marks the receipt as sent for admins", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockMarkReceiptSent.mockResolvedValue(true);

    const result = await markReceiptSentAction(1);

    expect(result.success).toBe(true);
    expect(mockMarkReceiptSent).toHaveBeenCalledWith(1);
  });

  it("does nothing without admin access", async () => {
    mockCheckAdminAccess.mockResolvedValue({ success: false, message: "no" });

    const result = await markReceiptSentAction(1);

    expect(result.success).toBe(false);
    expect(mockMarkReceiptSent).not.toHaveBeenCalled();
  });
});

describe("attachSignedReceiptAction", () => {
  it("stores the signed file and marks it signed", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockGetContributionById.mockResolvedValue({
      id: 1,
      thirdPartyReceiptNumber: "RT-2026-001",
    });
    mockAttachSignedReceipt.mockResolvedValue({ id: 1 });

    const result = await attachSignedReceiptAction(signedFile);

    expect(result.success).toBe(true);
    expect(mockAttachSignedReceipt).toHaveBeenCalledWith(1, {
      fileId: "drive-1",
      fileUrl: signedFile.fileUrl,
      fileName: signedFile.fileName,
    });
  });

  it("rejects contributions without a receipt", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockGetContributionById.mockResolvedValue({ id: 1 });

    const result = await attachSignedReceiptAction(signedFile);

    expect(result.success).toBe(false);
    expect(result.message).toBe(
      translations.thirdPartyReceipt.errors.receiptNotFound
    );
    expect(mockAttachSignedReceipt).not.toHaveBeenCalled();
  });

  it("rejects a missing file", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);

    const result = await attachSignedReceiptAction({
      ...signedFile,
      fileId: "",
    });

    expect(result.success).toBe(false);
    expect(mockGetContributionById).not.toHaveBeenCalled();
  });
});

describe("exportReceiptsAction", () => {
  it("exports the filtered receipts as CSV", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockGetContributionsWithReceipts.mockResolvedValue([
      {
        id: 1,
        date: "2026-03-01",
        amount: 350000,
        payerDocType: "CC",
        payerDocNumber: "8060571",
        payerName: "Ana",
        payerAddress: "Calle 1",
        payerMunicipality: "Guarne",
        thirdPartyReceiptNumber: "RT-2026-001",
        thirdPartyReceiptStatus: "signed",
        lot: { id: "lot-1", lotNumber: "E2-1", owner: "Ana" },
      },
    ]);

    const result = await exportReceiptsAction({
      from: "2026-01-01",
      to: "2026-12-31",
      status: "signed",
    });

    expect(result.success).toBe(true);
    expect(result.filename).toBe(
      "recibos_terceros_2026-01-01_a_2026-12-31.csv"
    );
    expect(result.data).toContain('"RT-2026-001","Firmado"');
    expect(mockGetContributionsWithReceipts).toHaveBeenCalledWith({
      from: "2026-01-01",
      to: "2026-12-31",
      status: "signed",
      receivingAccountId: null,
    });
  });

  it("passes the account filter to the export", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);
    mockGetContributionsWithReceipts.mockResolvedValue([]);

    await exportReceiptsAction({ receivingAccountId: "acc-1" });

    expect(mockGetContributionsWithReceipts).toHaveBeenCalledWith(
      expect.objectContaining({ receivingAccountId: "acc-1" })
    );
  });

  it("rejects an inverted date range", async () => {
    mockCheckAdminAccess.mockResolvedValue(null);

    const result = await exportReceiptsAction({
      from: "2026-12-31",
      to: "2026-01-01",
    });

    expect(result.success).toBe(false);
    expect(mockGetContributionsWithReceipts).not.toHaveBeenCalled();
  });
});
