"use server";

import { z } from "zod";
import {
  updateExpense,
  deleteExpense,
  getExpenseById,
} from "@/lib/database/expenses";
import { translations } from "@/lib/translations";
import { logger } from "@/lib/logger";
import { checkAdminAccess } from "./helpers";
import {
  ExpenseSchema,
  revalidateExpensePages,
  saveNewExpense,
  validateNewExpense,
} from "@/lib/services/expense-service";

const UpdateExpense = ExpenseSchema.extend({
  id: z.coerce.number().positive(translations.errors.required),
});

export type ExpenseState = {
  errors?: {
    type?: string[];
    amount?: string[];
    date?: string[];
    description?: string[];
    category?: string[];
    receiptNumber?: string[];
  };
  message?: string | null;
  success?: boolean;
};

export async function createExpenseAction(
  prevState: ExpenseState,
  formData: FormData
): Promise<ExpenseState> {
  const actionTimer = logger.timer("Create Expense Action");

  const adminError = await checkAdminAccess<ExpenseState>(
    actionTimer,
    "Admin access required to create expenses"
  );
  if (adminError) return adminError;

  // Extract and validate data
  const rawData = {
    type: formData.get("type"),
    amount: formData.get("amount"),
    date: formData.get("date"),
    description: formData.get("description"),
    category: formData.get("category"),
    receiptNumber: formData.get("receiptNumber"),
    receiptFileId: formData.get("receiptFileId"),
    receiptFileUrl: formData.get("receiptFileUrl"),
    receiptFileName: formData.get("receiptFileName"),
  };

  const validated = validateNewExpense(rawData);

  if (!validated.success) {
    logger.error("Expense validation failed", new Error("Validation error"), {
      component: "createExpenseAction",
      errors: validated.errors,
    });

    actionTimer.end();
    return {
      errors: validated.errors,
      message: `${translations.errors.missingFields}. Failed to create expense.`,
      success: false,
    };
  }

  try {
    const result = await saveNewExpense(validated.data);

    if (!result) {
      logger.error(
        "Database operation failed",
        new Error("Create expense returned null"),
        {
          component: "createExpenseAction",
        }
      );
      actionTimer.end();
      return {
        message: "Database Error: Failed to create expense.",
        success: false,
      };
    }
  } catch (error) {
    const errorInstance =
      error instanceof Error ? error : new Error(String(error));
    logger.error("Database error during expense creation", errorInstance, {
      component: "createExpenseAction",
    });
    actionTimer.end();
    return {
      message: `${translations.errors.database}: Failed to create expense.`,
      success: false,
    };
  }

  revalidateExpensePages();
  actionTimer.end();

  return { message: `${translations.messages.created}.`, success: true };
}

export async function updateExpenseAction(
  prevState: ExpenseState,
  formData: FormData
): Promise<ExpenseState> {
  const actionTimer = logger.timer("Update Expense Action");

  const adminError = await checkAdminAccess<ExpenseState>(
    actionTimer,
    "Admin access required to update expenses"
  );
  if (adminError) return adminError;

  const rawData = {
    id: formData.get("id"),
    type: formData.get("type"),
    amount: formData.get("amount"),
    date: formData.get("date"),
    description: formData.get("description"),
    category: formData.get("category"),
    receiptNumber: formData.get("receiptNumber"),
    receiptFileId: formData.get("receiptFileId"),
    receiptFileUrl: formData.get("receiptFileUrl"),
    receiptFileName: formData.get("receiptFileName"),
  };

  const validatedFields = UpdateExpense.safeParse(rawData);

  if (!validatedFields.success) {
    logger.error(
      "Expense update validation failed",
      new Error("Validation error"),
      {
        component: "updateExpenseAction",
        errors: validatedFields.error.flatten().fieldErrors,
      }
    );

    actionTimer.end();
    return {
      errors: validatedFields.error.flatten().fieldErrors,
      message: `${translations.errors.missingFields}. Failed to update expense.`,
      success: false,
    };
  }

  const {
    id,
    type,
    amount,
    date,
    description,
    category,
    receiptNumber,
    receiptFileId,
    receiptFileUrl,
    receiptFileName,
  } = validatedFields.data;

  const existing = await getExpenseById(id);
  if (!existing) {
    actionTimer.end();
    return {
      message: `${translations.errors.database}: Failed to update expense.`,
      success: false,
    };
  }

  // Once approved, only description may change — amount/type/date/category
  // are certified by the Treasurer and locked for everyone, including
  // Admin. See docs/SPEC-TREASURER-ROLE.md, 7 and 8.
  if (
    existing.approvalStatus === "approved" &&
    (amount !== existing.amount ||
      type !== existing.type ||
      date !== existing.date ||
      (category || "") !== existing.category)
  ) {
    actionTimer.end();
    return {
      message: translations.errors.cannotEditApprovedField,
      success: false,
    };
  }

  try {
    const result = await updateExpense(id, {
      type,
      amount,
      date,
      description: description || "",
      category: category || "",
      receiptNumber: receiptNumber || null,
      receiptFileId: receiptFileId || null,
      receiptFileUrl: receiptFileUrl || null,
      receiptFileName: receiptFileName || null,
    });

    if (!result) {
      logger.error(
        "Database operation failed",
        new Error("Update expense returned null"),
        {
          component: "updateExpenseAction",
          expenseId: id,
        }
      );
      actionTimer.end();
      return {
        message: "Database Error: Failed to update expense.",
        success: false,
      };
    }
  } catch (error) {
    const errorInstance =
      error instanceof Error ? error : new Error(String(error));
    logger.error("Database error during expense update", errorInstance, {
      component: "updateExpenseAction",
      expenseId: id,
    });
    actionTimer.end();
    return {
      message: `${translations.errors.database}: Failed to update expense.`,
      success: false,
    };
  }

  revalidateExpensePages();
  actionTimer.end();

  return { message: `${translations.messages.updated}.`, success: true };
}

export async function deleteExpenseAction(id: number) {
  const actionTimer = logger.timer("Delete Expense Action");

  const adminError = await checkAdminAccess<ExpenseState>(
    actionTimer,
    "Admin access required to delete expenses"
  );
  if (adminError) return adminError;

  const existing = await getExpenseById(id);
  if (existing?.approvalStatus === "approved") {
    actionTimer.end();
    return {
      message: translations.errors.cannotDeleteApproved,
      success: false,
    };
  }

  try {
    const result = await deleteExpense(id);

    if (!result) {
      logger.error(
        "Database operation failed",
        new Error("Delete expense returned null"),
        {
          component: "deleteExpenseAction",
          expenseId: id,
        }
      );
      actionTimer.end();
      return {
        message: `${translations.errors.database}: Failed to delete expense.`,
        success: false,
      };
    }

    revalidateExpensePages();
    actionTimer.end();

    return { message: `${translations.messages.deleted}.`, success: true };
  } catch (error) {
    const errorInstance =
      error instanceof Error ? error : new Error(String(error));
    logger.error("Database error during expense deletion", errorInstance, {
      component: "deleteExpenseAction",
      expenseId: id,
    });
    actionTimer.end();

    return {
      message: `${translations.errors.database}: Failed to delete expense.`,
      success: false,
    };
  }
}
