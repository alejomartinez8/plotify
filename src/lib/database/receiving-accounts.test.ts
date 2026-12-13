import { describe, it, expect, afterEach, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  default: {
    contribution: { count: vi.fn() },
    receivingAccount: { delete: vi.fn(), findMany: vi.fn() },
  },
}));

import prisma from "@/lib/prisma";
import {
  deleteReceivingAccount,
  getReceivingAccounts,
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
});
