import { describe, it, expect, afterEach, vi } from "vitest";

const tx = {
  contribution: { create: vi.fn(), update: vi.fn() },
  lot: { update: vi.fn() },
  receiptSequence: { upsert: vi.fn() },
};

vi.mock("@/lib/prisma", () => ({
  default: {
    contribution: {
      updateMany: vi.fn(),
      update: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
    },
    $transaction: vi.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
  },
}));

import prisma from "@/lib/prisma";
import {
  countPendingPayers,
  createContribution,
  updateContribution,
  markReceiptSent,
  getContributionsWithReceipts,
  getReceiptsByAccount,
} from "./contributions";
import type { ThirdPartyReceiptData } from "@/lib/third-party-receipt";

const receipt: ThirdPartyReceiptData = {
  payerDocType: "CC",
  payerDocNumber: "8060571",
  payerName: "Ana",
  payerAddress: "Calle 1",
  payerMunicipality: "Guarne",
  payerPhone: null,
  payerEmail: null,
  paymentMethod: "transfer",
  paymentReference: null,
  transferChannel: "bre_b",
  receivingAccountId: "acc-1",
  receivingBank: "Bancolombia",
  accountLast4: null,
  receivingBreBKey: "@parcelajalisco",
  receivingHolderName: "Sergio Quintero",
  receivingHolderDocType: "CC",
  receivingHolderDocNumber: "8060571",
  workLocation: "Parcela Jalisco",
  workDescription: "Podas",
};

const row = (overrides = {}) => ({
  id: 7,
  lotId: "lot-1",
  type: "works",
  amount: 100,
  date: new Date(2026, 4, 2),
  approvalStatus: "pending",
  approvedAt: null,
  signedReceiptAt: null,
  thirdPartyReceiptNumber: null,
  ...overrides,
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("createContribution with receipt", () => {
  it("assigns the next yearly receipt number and updates the lot payer", async () => {
    tx.contribution.create.mockResolvedValue(row());
    tx.receiptSequence.upsert.mockResolvedValue({ year: 2026, lastNumber: 5 });
    tx.contribution.update.mockResolvedValue(
      row({ thirdPartyReceiptNumber: "RT-2026-005" })
    );

    const result = await createContribution(
      {
        lotId: "lot-1",
        type: "works",
        amount: 100,
        date: "2026-05-02",
        description: "",
      },
      receipt
    );

    expect(tx.receiptSequence.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { year: 2026 } })
    );
    expect(tx.contribution.update).toHaveBeenCalledWith({
      where: { id: 7 },
      data: expect.objectContaining({
        thirdPartyReceiptNumber: "RT-2026-005",
        thirdPartyReceiptStatus: "registered",
        payerDocNumber: "8060571",
      }),
    });
    expect(tx.lot.update).toHaveBeenCalledWith({
      where: { id: "lot-1" },
      data: expect.objectContaining({ payerName: "Ana", payerDocType: "CC" }),
    });
    expect(result?.thirdPartyReceiptNumber).toBe("RT-2026-005");
  });
});

describe("contribution with a pending third party", () => {
  const pending: ThirdPartyReceiptData = {
    ...receipt,
    payerDocType: null,
    payerDocNumber: null,
    payerName: null,
    payerAddress: null,
    payerMunicipality: null,
  };

  it("gets no receipt number and keeps the lot payer", async () => {
    tx.contribution.create.mockResolvedValue(row());
    tx.contribution.update.mockResolvedValue(row());

    await createContribution(
      {
        lotId: "lot-1",
        type: "works",
        amount: 100,
        date: "2026-05-02",
        description: "",
      },
      pending
    );

    expect(tx.receiptSequence.upsert).not.toHaveBeenCalled();
    expect(tx.lot.update).not.toHaveBeenCalled();
    const { data } = tx.contribution.update.mock.calls[0][0];
    expect(data.paymentMethod).toBe("transfer");
    expect(data.thirdPartyReceiptNumber).toBeUndefined();
  });

  it("is counted by payment data without a receipt number", async () => {
    vi.mocked(prisma.contribution.count).mockResolvedValue(2);

    expect(await countPendingPayers()).toBe(2);
    expect(prisma.contribution.count).toHaveBeenCalledWith({
      where: { paymentMethod: { not: null }, thirdPartyReceiptNumber: null },
    });
  });
});

describe("updateContribution with receipt", () => {
  it("keeps an existing receipt number", async () => {
    tx.contribution.update
      .mockResolvedValueOnce(row({ thirdPartyReceiptNumber: "RT-2026-001" }))
      .mockResolvedValueOnce(row({ thirdPartyReceiptNumber: "RT-2026-001" }));

    await updateContribution(7, { amount: 200 }, receipt);

    expect(tx.receiptSequence.upsert).not.toHaveBeenCalled();
    const lastCall = tx.contribution.update.mock.calls[1][0];
    expect(lastCall.data.thirdPartyReceiptNumber).toBeUndefined();
  });

  it("numbers an older contribution the first time it gets receipt data", async () => {
    tx.contribution.update
      .mockResolvedValueOnce(row({ date: new Date(2025, 10, 3) }))
      .mockResolvedValueOnce(row({ thirdPartyReceiptNumber: "RT-2025-001" }));
    tx.receiptSequence.upsert.mockResolvedValue({ year: 2025, lastNumber: 1 });

    await updateContribution(7, { description: "x" }, receipt);

    expect(tx.receiptSequence.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ where: { year: 2025 } })
    );
  });
});

describe("markReceiptSent", () => {
  it("only updates registered receipts", async () => {
    vi.mocked(prisma.contribution.updateMany).mockResolvedValue({ count: 0 });

    expect(await markReceiptSent(7)).toBe(false);
    expect(prisma.contribution.updateMany).toHaveBeenCalledWith({
      where: { id: 7, thirdPartyReceiptStatus: "registered" },
      data: { thirdPartyReceiptStatus: "receipt_sent" },
    });
  });
});

describe("getContributionsWithReceipts", () => {
  it("filters by inclusive date range and status", async () => {
    vi.mocked(prisma.contribution.findMany).mockResolvedValue([]);

    await getContributionsWithReceipts({
      from: "2026-01-01",
      to: "2026-01-31",
      status: "signed",
    });

    const args = vi.mocked(prisma.contribution.findMany).mock.calls[0][0]!;
    expect(args.where).toMatchObject({
      thirdPartyReceiptNumber: { not: null },
      thirdPartyReceiptStatus: "signed",
      date: { gte: new Date(2026, 0, 1), lt: new Date(2026, 1, 1) },
    });
  });
});

describe("getContributionsWithReceipts by account", () => {
  it("keeps only transfers received in the account", async () => {
    vi.mocked(prisma.contribution.findMany).mockResolvedValue([]);

    await getContributionsWithReceipts({ receivingAccountId: "acc-1" });

    const args = vi.mocked(prisma.contribution.findMany).mock.calls[0][0]!;
    expect(args.where).toMatchObject({
      receivingAccountId: "acc-1",
      OR: [{ paymentMethod: null }, { paymentMethod: { not: "cash" } }],
    });
  });
});

describe("getReceiptsByAccount", () => {
  it("groups receipts by receiving account", async () => {
    const row = (id: number, receivingAccountId: string) =>
      ({
        id,
        receivingAccountId,
        date: new Date(2026, 2, id),
        approvalStatus: "approved",
        approvedAt: null,
        thirdPartyReceiptNumber: `RT-2026-00${id}`,
        lot: { id: "lot-1", lotNumber: "E2-1", owner: "Ana" },
      }) as never;
    vi.mocked(prisma.contribution.findMany).mockResolvedValue([
      row(1, "acc-1"),
      row(2, "acc-2"),
      row(3, "acc-1"),
    ]);

    const grouped = await getReceiptsByAccount();

    expect(grouped["acc-1"].map((c) => c.id)).toEqual([1, 3]);
    expect(grouped["acc-2"].map((c) => c.id)).toEqual([2]);
    expect(grouped["acc-1"][0].lot.lotNumber).toBe("E2-1");
  });
});
