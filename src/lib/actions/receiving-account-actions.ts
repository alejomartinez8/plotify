"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import {
  createReceivingAccount,
  deleteReceivingAccount,
  getReceivingAccounts,
  updateReceivingAccount,
} from "@/lib/database/receiving-accounts";
import { translations } from "@/lib/translations";
import { logger } from "@/lib/logger";
import { requireAdmin } from "@/lib/auth";
import {
  ACCOUNT_TYPES,
  ReceivingAccount,
} from "@/types/receiving-accounts.types";
import { checkAdminAccess } from "./helpers";

const t = translations.receivingAccounts;
const ADMIN_REQUIRED = "Admin access required to manage receiving accounts";

const trimmed = (value: unknown) =>
  typeof value === "string" ? value.trim() : "";

const ReceivingAccountSchema = z.object({
  bankName: z.preprocess(
    trimmed,
    z.string().min(1, t.errors.bankNameRequired).max(100)
  ),
  accountType: z.enum(ACCOUNT_TYPES, { message: t.errors.accountTypeRequired }),
  accountLast4: z.preprocess(
    trimmed,
    z.string().regex(/^\d{4}$/, t.errors.accountLast4Invalid)
  ),
  holderName: z
    .preprocess(trimmed, z.string().max(200))
    .transform((value) => value || null),
  // Checkbox: present ("on") when checked
  active: z.preprocess(
    (value) => value === "on" || value === "true",
    z.boolean()
  ),
});

const UpdateReceivingAccountSchema = ReceivingAccountSchema.extend({
  id: z.string().min(1, translations.errors.required),
});

export type ReceivingAccountState = {
  errors?: Partial<Record<string, string[]>>;
  message?: string | null;
  success?: boolean;
};

function readForm(formData: FormData) {
  return {
    id: formData.get("id"),
    bankName: formData.get("bankName"),
    accountType: formData.get("accountType"),
    accountLast4: formData.get("accountLast4"),
    holderName: formData.get("holderName"),
    active: formData.get("active"),
  };
}

function databaseError(error: unknown, component: string) {
  logger.error(
    "Database error on receiving account",
    error instanceof Error ? error : new Error(String(error)),
    { component }
  );
  return { success: false, message: translations.errors.database };
}

/** Accounts for the contribution form (admin only). */
export async function getReceivingAccountsAction(): Promise<
  ReceivingAccount[]
> {
  try {
    await requireAdmin();
    return await getReceivingAccounts();
  } catch {
    return [];
  }
}

export async function createReceivingAccountAction(
  prevState: ReceivingAccountState,
  formData: FormData
): Promise<ReceivingAccountState> {
  const timer = logger.timer("Create Receiving Account Action");
  const adminError = await checkAdminAccess<ReceivingAccountState>(
    timer,
    ADMIN_REQUIRED
  );
  if (adminError) return adminError;

  const validated = ReceivingAccountSchema.safeParse(readForm(formData));
  if (!validated.success) {
    timer.end();
    return {
      errors: validated.error.flatten().fieldErrors,
      message: translations.errors.missingFields,
      success: false,
    };
  }

  try {
    await createReceivingAccount(validated.data);
  } catch (error) {
    timer.end();
    return databaseError(error, "createReceivingAccountAction");
  }

  revalidatePath("/admin");
  timer.end();
  return { success: true, message: `${translations.messages.created}.` };
}

export async function updateReceivingAccountAction(
  prevState: ReceivingAccountState,
  formData: FormData
): Promise<ReceivingAccountState> {
  const timer = logger.timer("Update Receiving Account Action");
  const adminError = await checkAdminAccess<ReceivingAccountState>(
    timer,
    ADMIN_REQUIRED
  );
  if (adminError) return adminError;

  const validated = UpdateReceivingAccountSchema.safeParse(readForm(formData));
  if (!validated.success) {
    timer.end();
    return {
      errors: validated.error.flatten().fieldErrors,
      message: translations.errors.missingFields,
      success: false,
    };
  }

  const { id, ...data } = validated.data;
  try {
    await updateReceivingAccount(id, data);
  } catch (error) {
    timer.end();
    return databaseError(error, "updateReceivingAccountAction");
  }

  revalidatePath("/admin");
  timer.end();
  return { success: true, message: `${translations.messages.updated}.` };
}

export async function setReceivingAccountActiveAction(
  id: string,
  active: boolean
): Promise<ReceivingAccountState> {
  const timer = logger.timer("Toggle Receiving Account Action");
  const adminError = await checkAdminAccess<ReceivingAccountState>(
    timer,
    ADMIN_REQUIRED
  );
  if (adminError) return adminError;

  try {
    await updateReceivingAccount(id, { active });
  } catch (error) {
    timer.end();
    return databaseError(error, "setReceivingAccountActiveAction");
  }

  revalidatePath("/admin");
  timer.end();
  return { success: true, message: `${translations.messages.updated}.` };
}

export async function deleteReceivingAccountAction(
  id: string
): Promise<ReceivingAccountState> {
  const timer = logger.timer("Delete Receiving Account Action");
  const adminError = await checkAdminAccess<ReceivingAccountState>(
    timer,
    ADMIN_REQUIRED
  );
  if (adminError) return adminError;

  try {
    const deleted = await deleteReceivingAccount(id);
    if (!deleted) {
      timer.end();
      return { success: false, message: t.errors.inUse };
    }
  } catch (error) {
    timer.end();
    return databaseError(error, "deleteReceivingAccountAction");
  }

  revalidatePath("/admin");
  timer.end();
  return { success: true, message: `${translations.messages.deleted}.` };
}
