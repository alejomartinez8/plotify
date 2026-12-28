import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/prisma", () => {
  const db = {
    lot: { findFirst: vi.fn(), updateMany: vi.fn() },
    mcpAuditLog: { findUnique: vi.fn(), create: vi.fn() },
    $transaction: vi.fn(),
  };
  db.$transaction.mockImplementation((work) => work(db));
  return { default: db };
});

import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { translations } from "@/lib/translations";
import { prepareLotPayer, updateLotPayer } from "./lot-payer";

const admin = "admin@example.com";
const emptyPayer = {
  payerDocType: null,
  payerDocNumber: null,
  payerName: null,
  payerAddress: null,
  payerMunicipality: null,
  payerPhone: null,
  payerEmail: null,
};
const lot = { id: "lot-1", lotNumber: "12", owner: "Ana", ...emptyPayer };
const input = {
  lotNumber: "12",
  payerDocType: "CC",
  payerDocNumber: "10 203040",
  payerName: "Ana Prueba",
  payerAddress: "Calle 1",
  payerMunicipality: "Medellín",
  payerPhone: "300. 1234567",
  payerEmail: "ana@example.com",
};
const stored = {
  payerDocType: "CC",
  payerDocNumber: "10203040",
  payerName: "Ana Prueba",
  payerAddress: "Calle 1",
  payerMunicipality: "Medellín",
  payerPhone: "3001234567",
  payerEmail: "ana@example.com",
};

async function tokenFor(data = input) {
  const prepared = await prepareLotPayer(admin, data);
  if (!prepared.ready) throw new Error(JSON.stringify(prepared.errors));
  return prepared.confirmationToken;
}

describe("third party of a lot", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXTAUTH_SECRET", "test-secret");
    vi.mocked(prisma.lot.findFirst).mockResolvedValue(lot as never);
    vi.mocked(prisma.lot.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(prisma.mcpAuditLog.findUnique).mockResolvedValue(null);
  });

  it("shows the cleaned-up change and saves nothing", async () => {
    const prepared = await prepareLotPayer(admin, input);
    expect(prepared).toMatchObject({
      ready: true,
      owner: "Ana",
      missingForReceipt: [],
      warnings: [],
    });
    if (!prepared.ready) return;
    expect(prepared.changes).toContainEqual({
      field: "payerDocNumber",
      before: null,
      after: "10203040",
    });
    expect(prisma.lot.updateMany).not.toHaveBeenCalled();
  });

  it("keeps the fields that were not given and hides the stored document", async () => {
    vi.mocked(prisma.lot.findFirst).mockResolvedValue({
      ...lot,
      ...stored,
    } as never);
    const prepared = await prepareLotPayer(admin, {
      lotNumber: "12",
      payerDocNumber: "99887766",
      payerName: "",
    });
    expect(prepared).toMatchObject({
      changes: [
        { field: "payerDocNumber", before: "•••040", after: "99887766" },
      ],
      warnings: [translations.mcp.replacesLotPayer],
    });
    expect(JSON.stringify(prepared)).not.toContain("10203040");
  });

  it("lists what is still missing for a receipt", async () => {
    expect(
      await prepareLotPayer(admin, { lotNumber: "12", payerName: "Ana" })
    ).toMatchObject({
      ready: true,
      missingForReceipt: [
        "payerDocType",
        "payerDocNumber",
        "payerAddress",
        "payerMunicipality",
      ],
    });
  });

  it("rejects invalid data, unknown lots and changes that change nothing", async () => {
    expect(
      await prepareLotPayer(admin, { ...input, payerEmail: "not-an-email" })
    ).toMatchObject({
      ready: false,
      errors: { payerEmail: expect.any(Array) },
    });

    vi.mocked(prisma.lot.findFirst).mockResolvedValue({
      ...lot,
      ...stored,
    } as never);
    expect(await prepareLotPayer(admin, input)).toMatchObject({
      errors: { payer: [translations.mcp.payerUnchanged] },
    });

    vi.mocked(prisma.lot.findFirst).mockResolvedValue(null);
    expect(await prepareLotPayer(admin, input)).toMatchObject({
      errors: { lotNumber: expect.any(Array) },
    });
  });

  it("saves the confirmed change and records who made it", async () => {
    const token = await tokenFor();
    expect(await updateLotPayer(admin, input, token)).toEqual({
      status: "updated",
      alreadyUpdated: false,
      lotNumber: "12",
    });
    expect(prisma.lot.updateMany).toHaveBeenCalledWith({
      where: { id: "lot-1", ...emptyPayer },
      data: stored,
    });
    expect(prisma.mcpAuditLog.create).toHaveBeenCalledWith({
      data: {
        actorEmail: admin,
        tool: "update_lot_payer",
        recordType: "lot",
        lotId: "lot-1",
        confirmationToken: token,
      },
    });
    expect(revalidatePath).toHaveBeenCalledWith("/lots");
  });

  it("refuses other data, another person or a lot that changed meanwhile", async () => {
    const token = await tokenFor();
    const refused = { status: "not_confirmed" };
    expect(
      await updateLotPayer(admin, { ...input, payerName: "Luis" }, token)
    ).toEqual(refused);
    expect(await updateLotPayer("other@example.com", input, token)).toEqual(
      refused
    );

    vi.mocked(prisma.lot.updateMany).mockResolvedValue({ count: 0 });
    expect(await updateLotPayer(admin, input, token)).toEqual(refused);

    vi.mocked(prisma.lot.findFirst).mockResolvedValue({
      ...lot,
      payerName: "Someone else",
    } as never);
    expect(await updateLotPayer(admin, input, token)).toEqual(refused);
    expect(prisma.mcpAuditLog.create).not.toHaveBeenCalled();
  });

  it("accepts a retry of a change that was already saved", async () => {
    const token = await tokenFor();
    vi.mocked(prisma.mcpAuditLog.findUnique).mockResolvedValue({
      actorEmail: admin,
    } as never);
    expect(await updateLotPayer(admin, input, token)).toMatchObject({
      status: "updated",
      alreadyUpdated: true,
    });
    expect(prisma.lot.updateMany).not.toHaveBeenCalled();
  });
});
