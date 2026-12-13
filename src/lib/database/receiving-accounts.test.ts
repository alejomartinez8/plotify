import { describe, it, expect, afterEach, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  default: {
    contribution: { count: vi.fn(), groupBy: vi.fn() },
    receivingAccount: { delete: vi.fn(), findMany: vi.fn() },
  },
}));

import prisma from "@/lib/prisma";
import {
  deleteReceivingAccount,
  getReceivingAccounts,
  getReceivingAccountsWithTotals,
} from "./receiving-accounts";

describe("receiving accounts database", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("does not delete an account used by contributions", async () => {
    vi.mocked(prisma.contribution.count).mockResolvedValue(2);

    expect(await deleteReceivingAccount("acc-1")).toBe(false);
    expect(prisma.receivingAccount.delete).not.toHaveBeenCalled();
  });

  it("deletes an unused account", async () => {
    vi.mocked(prisma.contribution.count).mockResolvedValue(0);

    expect(await deleteReceivingAccount("acc-1")).toBe(true);
    expect(prisma.receivingAccount.delete).toHaveBeenCalledWith({
      where: { id: "acc-1" },
    });
  });

  it("lists active accounts first", async () => {
    vi.mocked(prisma.receivingAccount.findMany).mockResolvedValue([]);

    await getReceivingAccounts();

    expect(prisma.receivingAccount.findMany).toHaveBeenCalledWith({
      orderBy: [{ active: "desc" }, { bankName: "asc" }],
    });
  });

  it("adds the total and count received in each account", async () => {
    const base = {
      accountType: "savings",
      accountLast4: "4321",
      breBKeyType: null,
      breBKey: null,
      holderName: null,
      holderDocType: null,
      holderDocNumber: null,
      active: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    vi.mocked(prisma.receivingAccount.findMany).mockResolvedValue([
      { ...base, id: "acc-1", bankName: "Bancolombia" },
      { ...base, id: "acc-2", bankName: "Davivienda" },
    ]);
    vi.mocked(prisma.contribution.groupBy).mockResolvedValue([
      {
        receivingAccountId: "acc-1",
        _sum: { amount: 350000 },
        _count: { _all: 3 },
      },
    ] as never);

    const accounts = await getReceivingAccountsWithTotals();

    expect(
      accounts.map((a) => [a.id, a.totalReceived, a.contributionsCount])
    ).toEqual([
      ["acc-1", 350000, 3],
      ["acc-2", 0, 0],
    ]);
  });
});
