import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/database/receiving-accounts", () => ({
  getReceivingAccountById: vi.fn(),
}));
vi.mock("@/lib/prisma", () => {
  const db = {
    lot: { findFirst: vi.fn(), update: vi.fn() },
    contribution: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    expense: { findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn() },
    receiptSequence: { upsert: vi.fn() },
    mcpAuditLog: { findUnique: vi.fn(), create: vi.fn() },
    $transaction: vi.fn(),
  };
  db.$transaction.mockImplementation((work) => work(db));
  return { default: db };
});

import { revalidatePath } from "next/cache";
import { getReceivingAccountById } from "@/lib/database/receiving-accounts";
import prisma from "@/lib/prisma";
import { translations } from "@/lib/translations";
import {
  prepareContribution,
  prepareExpense,
  registerContribution,
  registerExpense,
} from "./registrations";

const admin = "admin@example.com";
const lot = {
  id: "lot-1",
  lotNumber: "12",
  owner: "Ana",
  payerDocType: "CC",
  payerDocNumber: "8060571",
  payerName: "Ana",
  payerAddress: "Calle 1",
  payerMunicipality: "Medellín",
  payerPhone: null,
  payerEmail: null,
};
const input = {
  lotNumber: "12",
  type: "maintenance",
  amount: 180000,
  date: "2026-12-20",
  paymentMethod: "transfer",
  transferChannel: "bank_transfer",
  paymentReference: "M123",
  receivingAccountId: "acc-1",
};
const expense = {
  type: "works",
  amount: 50000,
  date: "2026-12-20",
  description: "Paint",
};
const saved = {
  id: 7,
  ...input,
  description: "",
  date: new Date(2026, 11, 20),
  approvalStatus: "pending",
  approvedAt: null,
  signedReceiptAt: null,
  thirdPartyReceiptNumber: "RT-2026-001",
  lot: { lotNumber: "12" },
};

async function tokenFor(data = input) {
  const prepared = await prepareContribution(admin, data);
  if (!prepared.ready) throw new Error(JSON.stringify(prepared.errors));
  return prepared.confirmationToken;
}

describe("MCP registrations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXTAUTH_SECRET", "test-secret");
    vi.mocked(prisma.lot.findFirst).mockResolvedValue(lot as never);
    vi.mocked(prisma.contribution.findMany).mockResolvedValue([]);
    vi.mocked(prisma.contribution.create).mockResolvedValue(saved as never);
    vi.mocked(prisma.contribution.update).mockResolvedValue(saved as never);
    vi.mocked(prisma.contribution.findUnique).mockResolvedValue(saved as never);
    vi.mocked(prisma.expense.findMany).mockResolvedValue([]);
    vi.mocked(prisma.expense.create).mockResolvedValue({ id: 9 } as never);
    vi.mocked(prisma.expense.findUnique).mockResolvedValue({
      approvalStatus: "pending",
    } as never);
    vi.mocked(prisma.receiptSequence.upsert).mockResolvedValue({
      year: 2026,
      lastNumber: 1,
    });
    vi.mocked(prisma.mcpAuditLog.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.mcpAuditLog.create).mockResolvedValue({} as never);
    vi.mocked(getReceivingAccountById).mockResolvedValue({
      id: "acc-1",
      bankName: "Bank",
      accountLast4: "1234",
      active: true,
    } as never);
  });

  it("prepares a contribution with the lot's payer and saves nothing", async () => {
    const prepared = await prepareContribution(admin, input);
    expect(prepared).toMatchObject({
      ready: true,
      summary: { owner: "Ana", payerDocument: "C.C. •••571" },
      warnings: [],
    });
    expect(JSON.stringify(prepared)).not.toContain("8060571");
    expect(prisma.contribution.create).not.toHaveBeenCalled();
    expect(prisma.receiptSequence.upsert).not.toHaveBeenCalled();
  });

  it("lists every missing field at once", async () => {
    vi.mocked(prisma.lot.findFirst).mockResolvedValue(null);
    const prepared = await prepareContribution(admin, {});
    expect(prepared.ready).toBe(false);
    if (prepared.ready) return;
    expect(Object.keys(prepared.errors)).toEqual(
      expect.arrayContaining([
        "lotNumber",
        "type",
        "amount",
        "date",
        "payerName",
        "paymentMethod",
      ])
    );
  });

  it("rejects a date that does not exist and warns about a future one", async () => {
    expect(
      await prepareContribution(admin, { ...input, date: "2026-02-30" })
    ).toMatchObject({ ready: false, errors: { date: expect.any(Array) } });
    expect(
      await prepareContribution(admin, { ...input, date: "2999-01-01" })
    ).toMatchObject({ warnings: [translations.mcp.futureDate] });
  });

  it("warns when the payer stored on the lot will change", async () => {
    expect(
      await prepareContribution(admin, { ...input, payerName: "Luis" })
    ).toMatchObject({ warnings: [translations.mcp.updatesLotPayer] });
  });

  it("takes the transfer channel from an account with a single one", async () => {
    const { transferChannel: _channel, ...withoutChannel } = input;
    expect(await prepareContribution(admin, withoutChannel)).toMatchObject({
      ready: true,
      summary: { transferChannel: "bank_transfer", accountLast4: "1234" },
    });
  });

  it("asks for the payer when it is missing and not marked as pending", async () => {
    vi.mocked(prisma.lot.findFirst).mockResolvedValue({
      id: "lot-12",
      lotNumber: "12",
      owner: "Ana",
    } as never);
    expect(await prepareContribution(admin, input)).toMatchObject({
      ready: false,
      errors: { payerName: expect.any(Array) },
    });
  });

  it("registers a pending payer without a receipt number", async () => {
    const pending = { ...input, payerPending: true };
    const unnumbered = { ...saved, thirdPartyReceiptNumber: null };
    vi.mocked(prisma.contribution.create).mockResolvedValue(
      unnumbered as never
    );
    vi.mocked(prisma.contribution.findUnique).mockResolvedValue(
      unnumbered as never
    );

    const prepared = await prepareContribution(admin, pending);
    expect(prepared).toMatchObject({
      ready: true,
      summary: { payerPending: true, payerName: null, payerDocument: null },
      warnings: [translations.mcp.payerPending],
    });
    if (!prepared.ready) return;

    const confirmation = {
      confirmationToken: prepared.confirmationToken,
      allowDuplicate: false,
    };
    // Confirming "pending" does not allow saving with the lot's payer
    expect(
      await registerContribution(admin, input, confirmation)
    ).toMatchObject({ status: "not_confirmed" });

    expect(
      await registerContribution(admin, pending, confirmation)
    ).toMatchObject({ status: "registered", receiptNumber: null });
    expect(prisma.receiptSequence.upsert).not.toHaveBeenCalled();
    expect(prisma.lot.update).not.toHaveBeenCalled();
  });

  it("registers the confirmed contribution and records who did it", async () => {
    const confirmationToken = await tokenFor();
    const result = await registerContribution(admin, input, {
      confirmationToken,
      allowDuplicate: false,
    });
    expect(result).toMatchObject({
      status: "registered",
      alreadyRegistered: false,
      id: 7,
      approvalStatus: "pending",
      receiptNumber: "RT-2026-001",
    });
    expect(prisma.mcpAuditLog.create).toHaveBeenCalledWith({
      data: {
        actorEmail: admin,
        tool: "create_contribution",
        recordType: "contribution",
        recordId: 7,
        confirmationToken,
      },
    });
    // Shown in the tables and printed on the DIAN receipt, respectively
    expect(prisma.contribution.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ receiptNumber: "M123" }),
    });
    expect(prisma.contribution.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ paymentReference: "M123" }),
      })
    );
    expect(revalidatePath).toHaveBeenCalledWith("/income");
  });

  it("refuses data that changed after it was confirmed", async () => {
    const confirmationToken = await tokenFor();
    const result = await registerContribution(
      admin,
      { ...input, amount: 1800000 },
      { confirmationToken, allowDuplicate: false }
    );
    expect(result.status).toBe("not_confirmed");
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("returns the first record when a request is retried", async () => {
    const confirmationToken = await tokenFor();
    vi.mocked(prisma.mcpAuditLog.findUnique).mockResolvedValue({
      recordId: 7,
    } as never);
    const result = await registerContribution(admin, input, {
      confirmationToken,
      allowDuplicate: false,
    });
    expect(result).toMatchObject({ alreadyRegistered: true, id: 7 });
    expect(prisma.contribution.create).not.toHaveBeenCalled();
  });

  it("stops on a possible duplicate unless it is allowed", async () => {
    vi.mocked(prisma.contribution.findMany).mockResolvedValue([saved] as never);
    const confirmationToken = await tokenFor();
    expect(
      await registerContribution(admin, input, {
        confirmationToken,
        allowDuplicate: false,
      })
    ).toMatchObject({ status: "duplicate", possibleDuplicates: [{ id: 7 }] });
    expect(prisma.contribution.create).not.toHaveBeenCalled();

    expect(
      await registerContribution(admin, input, {
        confirmationToken,
        allowDuplicate: true,
      })
    ).toMatchObject({ status: "registered" });
  });

  it("rejects an inactive receiving account", async () => {
    vi.mocked(getReceivingAccountById).mockResolvedValue({
      id: "acc-1",
      active: false,
    } as never);
    expect(await prepareContribution(admin, input)).toMatchObject({
      ready: false,
      errors: { receivingAccountId: expect.any(Array) },
    });
  });

  it("prepares and registers an expense", async () => {
    const prepared = await prepareExpense(admin, expense);
    if (!prepared.ready) throw new Error("expected valid input");
    expect(prisma.expense.create).not.toHaveBeenCalled();
    expect(
      await registerExpense(admin, expense, {
        confirmationToken: prepared.confirmationToken,
        allowDuplicate: false,
      })
    ).toMatchObject({ status: "registered", id: 9 });
    expect(revalidatePath).toHaveBeenCalledWith("/expenses");
  });
});
