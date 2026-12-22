import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/database/expenses", () => ({ createExpense: vi.fn() }));

import { createExpense } from "@/lib/database/expenses";
import { saveNewExpense, validateNewExpense } from "./expense-service";

const input = { type: "works", amount: 50000, date: "2026-12-20" };

describe("expense service", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects an amount of zero", () => {
    expect(validateNewExpense({ ...input, amount: 0 })).toMatchObject({
      success: false,
      errors: { amount: expect.any(Array) },
    });
  });

  it("saves typed data with defaults for optional fields", async () => {
    const result = validateNewExpense(input);
    if (!result.success) throw new Error("expected valid input");
    expect(createExpense).not.toHaveBeenCalled();
    await saveNewExpense(result.data);
    expect(createExpense).toHaveBeenCalledWith({
      ...input,
      description: "",
      category: "",
      receiptNumber: null,
      receiptFileId: null,
      receiptFileUrl: null,
      receiptFileName: null,
    });
  });
});
