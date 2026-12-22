import { z } from "zod";
import { revalidatePath } from "next/cache";
import { createExpense } from "@/lib/database/expenses";
import { translations } from "@/lib/translations";
import { Expense } from "@/types/expenses.types";

export const ExpenseSchema = z.object({
  type: z.enum(["maintenance", "works", "others"], {
    message: translations.errors.typeRequired,
  }),
  amount: z.coerce.number().positive(translations.errors.amountPositive),
  date: z.string().min(1, translations.errors.dateRequired),
  description: z.string().optional(),
  category: z.string().optional(),
  receiptNumber: z.string().optional(),
  receiptFileId: z.string().nullable().optional(),
  receiptFileUrl: z.string().nullable().optional(),
  receiptFileName: z.string().nullable().optional(),
});

export type ValidExpense = z.infer<typeof ExpenseSchema>;

/** Checks everything a new expense needs, without saving it. */
export function validateNewExpense(input: Record<string, unknown>) {
  const result = ExpenseSchema.safeParse(input);
  return result.success
    ? { success: true as const, data: result.data }
    : {
        success: false as const,
        errors: result.error.flatten().fieldErrors,
      };
}

/** Validated expense as it is stored, with empty optional fields. */
export function toExpenseData(expense: ValidExpense) {
  return {
    type: expense.type,
    amount: expense.amount,
    date: expense.date,
    description: expense.description || "",
    category: expense.category || "",
    receiptNumber: expense.receiptNumber || null,
    receiptFileId: expense.receiptFileId || null,
    receiptFileUrl: expense.receiptFileUrl || null,
    receiptFileName: expense.receiptFileName || null,
  };
}

/** Saves a validated expense as pending. Returns null on failure. */
export async function saveNewExpense(
  expense: ValidExpense
): Promise<Expense | null> {
  return createExpense(toExpenseData(expense));
}

/** Refreshes every page that shows expenses. */
export function revalidateExpensePages(): void {
  revalidatePath("/expenses");
  revalidatePath("/");
}
