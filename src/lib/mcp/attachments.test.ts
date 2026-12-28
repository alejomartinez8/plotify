import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/prisma", () => {
  const table = () => ({ updateMany: vi.fn(), findUnique: vi.fn() });
  const db = {
    contribution: table(),
    expense: table(),
    mcpAuditLog: { create: vi.fn() },
    $transaction: vi.fn(),
  };
  db.$transaction.mockImplementation((work) => work(db));
  return { default: db };
});

import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import { attachReceiptFile, setReceiptNumber } from "./attachments";

const admin = "admin@example.com";
const driveFileId = "1aBcDeFgHiJkLmNoPqRsTuVwXyZ";
const input = {
  kind: "contribution" as const,
  recordId: 7,
  driveFileId,
  fileName: "2026-12-13_lote-20_001.jpeg",
};

describe("attachReceiptFile", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.contribution.updateMany).mockResolvedValue({ count: 1 });
    vi.mocked(prisma.expense.updateMany).mockResolvedValue({ count: 1 });
  });

  it("links the file only if the record has none, and records who did it", async () => {
    expect(await attachReceiptFile(admin, input)).toEqual({
      status: "attached",
      alreadyAttached: false,
      fileUrl: `https://drive.google.com/uc?export=view&id=${driveFileId}`,
    });
    expect(prisma.contribution.updateMany).toHaveBeenCalledWith({
      where: {
        id: 7,
        AND: [
          { OR: [{ receiptFileId: null }, { receiptFileId: "" }] },
          { OR: [{ receiptFileUrl: null }, { receiptFileUrl: "" }] },
        ],
      },
      data: {
        receiptFileId: driveFileId,
        receiptFileUrl: `https://drive.google.com/uc?export=view&id=${driveFileId}`,
        receiptFileName: input.fileName,
      },
    });
    expect(prisma.mcpAuditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorEmail: admin,
        tool: "attach_receipt_file",
        recordType: "contribution",
        recordId: 7,
      }),
    });
    expect(revalidatePath).toHaveBeenCalledWith("/income");
  });

  it("links a file to an expense", async () => {
    await attachReceiptFile(admin, { ...input, kind: "expense" });
    expect(prisma.expense.updateMany).toHaveBeenCalled();
    expect(prisma.contribution.updateMany).not.toHaveBeenCalled();
    expect(revalidatePath).toHaveBeenCalledWith("/expenses");
  });

  it("does not replace a file, and accepts a retry with the same one", async () => {
    vi.mocked(prisma.contribution.updateMany).mockResolvedValue({ count: 0 });
    vi.mocked(prisma.contribution.findUnique).mockResolvedValue({
      receiptFileId: "another",
    } as never);
    expect(await attachReceiptFile(admin, input)).toEqual({
      status: "has_file",
    });

    vi.mocked(prisma.contribution.findUnique).mockResolvedValue({
      receiptFileId: driveFileId,
    } as never);
    expect(await attachReceiptFile(admin, input)).toMatchObject({
      status: "attached",
      alreadyAttached: true,
    });

    vi.mocked(prisma.contribution.findUnique).mockResolvedValue(null);
    expect(await attachReceiptFile(admin, input)).toEqual({
      status: "not_found",
    });
    expect(prisma.mcpAuditLog.create).not.toHaveBeenCalled();
  });
});

describe("setReceiptNumber", () => {
  const number = {
    kind: "contribution" as const,
    recordId: 7,
    receiptNumber: "TR1",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.contribution.updateMany).mockResolvedValue({ count: 1 });
  });

  it("fills in the number only if it is empty, and records who did it", async () => {
    expect(await setReceiptNumber(admin, number)).toEqual({
      status: "saved",
      alreadySaved: false,
      receiptNumber: "TR1",
    });
    expect(prisma.contribution.updateMany).toHaveBeenCalledWith({
      where: {
        id: 7,
        AND: [{ OR: [{ receiptNumber: null }, { receiptNumber: "" }] }],
      },
      data: { receiptNumber: "TR1" },
    });
    expect(prisma.mcpAuditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tool: "set_receipt_number",
        recordId: 7,
      }),
    });
  });

  it("does not change a number, and accepts a retry with the same one", async () => {
    vi.mocked(prisma.contribution.updateMany).mockResolvedValue({ count: 0 });
    const find = vi.mocked(prisma.contribution.findUnique);

    find.mockResolvedValue({ receiptNumber: "4433" } as never);
    expect(await setReceiptNumber(admin, number)).toEqual({
      status: "has_number",
      receiptNumber: "4433",
    });

    find.mockResolvedValue({ receiptNumber: "TR1" } as never);
    expect(await setReceiptNumber(admin, number)).toMatchObject({
      status: "saved",
      alreadySaved: true,
    });

    find.mockResolvedValue(null);
    expect(await setReceiptNumber(admin, number)).toEqual({
      status: "not_found",
    });
    expect(prisma.mcpAuditLog.create).not.toHaveBeenCalled();
  });
});
