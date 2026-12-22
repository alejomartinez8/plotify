import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/database/contributions", () => ({
  createContribution: vi.fn(),
}));
vi.mock("@/lib/database/receiving-accounts", () => ({
  getReceivingAccountById: vi.fn(),
}));

import { createContribution } from "@/lib/database/contributions";
import { getReceivingAccountById } from "@/lib/database/receiving-accounts";
import {
  saveNewContribution,
  validateNewContribution,
} from "./contribution-service";

const input = {
  lotId: "lot-1",
  type: "maintenance",
  amount: 180000,
  date: "2026-12-20",
  payerDocType: "CC",
  payerDocNumber: "8.060.571",
  payerName: "Ana",
  payerAddress: "Calle 1",
  payerMunicipality: "Medellín",
  paymentMethod: "transfer",
  transferChannel: "bank_transfer",
  receivingAccountId: "acc-1",
};

const account = {
  id: "acc-1",
  bankName: "Bank",
  accountLast4: "1234",
  breBKey: null,
  holderName: "Holder",
  holderDocType: "CC",
  holderDocNumber: "123456",
  active: true,
};

describe("contribution service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getReceivingAccountById).mockResolvedValue(account as never);
  });

  it("validates typed data without saving it", async () => {
    const result = await validateNewContribution(input);
    expect(result).toMatchObject({
      success: true,
      data: {
        contribution: { amount: 180000 },
        receipt: { payerDocNumber: "8060571", receivingBank: "Bank" },
      },
    });
    expect(createContribution).not.toHaveBeenCalled();
  });

  it("reports contribution and receipt errors together", async () => {
    const result = await validateNewContribution({
      ...input,
      lotId: "",
      payerName: "",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(Object.keys(result.errors).sort()).toEqual(["lotId", "payerName"]);
    }
  });

  it("rejects an inactive receiving account", async () => {
    vi.mocked(getReceivingAccountById).mockResolvedValue({
      ...account,
      active: false,
    } as never);
    const result = await validateNewContribution(input);
    expect(result).toMatchObject({
      success: false,
      errors: { receivingAccountId: expect.any(Array) },
    });
  });

  it("saves with empty optional fields as null", async () => {
    const result = await validateNewContribution(input);
    if (!result.success) throw new Error("expected valid input");
    await saveNewContribution(result.data);
    expect(createContribution).toHaveBeenCalledWith(
      expect.objectContaining({
        lotId: "lot-1",
        description: "",
        receiptFileId: null,
      }),
      result.data.receipt
    );
  });
});
