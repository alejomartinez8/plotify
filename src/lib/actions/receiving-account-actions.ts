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
  BRE_B_KEY_TYPES,
  ReceivingAccount,
} from "@/types/receiving-accounts.types";
import { isValidBreBKey, normalizeBreBKey } from "@/lib/bre-b";
import { DOC_TYPES } from "@/types/third-party-receipt.types";
import {
  isValidDocNumber,
  normalizeDocNumber,
} from "@/lib/third-party-receipt";
import { checkAdminAccess } from "./helpers";

const t = translations.receivingAccounts;
const ADMIN_REQUIRED = "Admin access required to manage receiving accounts";

const trimmed = (value: unknown) =>
  typeof value === "string" ? value.trim() : "";

const ReceivingAccountFields = z.object({
  bankName: z.preprocess(
    trimmed,
    z.string().min(1, t.errors.bankNameRequired).max(100)
  ),
  accountType: z.enum(ACCOUNT_TYPES, { message: t.errors.accountTypeRequired }),
  accountLast4: z
    .preprocess(
      trimmed,
      z.string().regex(/^(\d{4})?$/, t.errors.accountLast4Invalid)
    )
    .transform((value) => value || null),
  // "none" comes from the select when the account has no Bre-B key
  breBKeyType: z
    .preprocess(
      (value) => (value === "none" ? "" : trimmed(value)),
      z.union([z.literal(""), z.enum(BRE_B_KEY_TYPES)])
    )
    .transform((value) => value || null),
  breBKey: z
    .preprocess(trimmed, z.string().max(100))
    .transform((value) => value || null),
  // The holder receives the funds and signs the receipts
  holderName: z.preprocess(
    trimmed,
    z.string().min(1, t.errors.holderNameRequired).max(200)
  ),
  holderDocType: z.enum(DOC_TYPES, { message: t.errors.holderDocTypeRequired }),
  holderDocNumber: z
    .preprocess(
      trimmed,
      z.string().min(1, t.errors.holderDocNumberInvalid).max(20)
    )
    .transform(normalizeDocNumber),
  // Checkbox: present ("on") when checked
  active: z.preprocess(
    (value) => value === "on" || value === "true",
    z.boolean()
  ),
});

type AccountFields = z.infer<typeof ReceivingAccountFields>;

/**
 * An account needs its last 4 digits, a Bre-B key, or both. The key is
 * normalized and validated against its type.
 */
function refineAccount<T extends AccountFields>(data: T, ctx: z.RefinementCtx) {
  if (
    data.holderDocType &&
    data.holderDocNumber &&
    !isValidDocNumber(data.holderDocType, data.holderDocNumber)
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["holderDocNumber"],
      message: t.errors.holderDocNumberInvalid,
    });
  }
  if (!data.accountLast4 && !data.breBKey) {
    ctx.addIssue({
      code: "custom",
      path: ["accountLast4"],
      message: t.errors.last4OrKeyRequired,
    });
  }
  if (data.breBKey && !data.breBKeyType) {
    ctx.addIssue({
      code: "custom",
      path: ["breBKeyType"],
      message: t.errors.breBKeyTypeRequired,
    });
  }
  if (data.breBKeyType && !data.breBKey) {
    ctx.addIssue({
      code: "custom",
      path: ["breBKey"],
      message: t.errors.breBKeyInvalid,
    });
  }
}

function normalizeAccount<T extends AccountFields>(data: T): T {
  return data.breBKeyType && data.breBKey
    ? { ...data, breBKey: normalizeBreBKey(data.breBKeyType, data.breBKey) }
    : data;
}

function checkKeyFormat<T extends AccountFields>(
  data: T,
  ctx: z.RefinementCtx
) {
  if (
    data.breBKeyType &&
    data.breBKey &&
    !isValidBreBKey(data.breBKeyType, data.breBKey)
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["breBKey"],
      message: t.errors.breBKeyInvalid,
    });
  }
}

const ReceivingAccountSchema = ReceivingAccountFields.superRefine(refineAccount)
  .transform(normalizeAccount)
  .superRefine(checkKeyFormat);

const UpdateReceivingAccountSchema = ReceivingAccountFields.extend({
  id: z.string().min(1, translations.errors.required),
})
  .superRefine(refineAccount)
  .transform(normalizeAccount)
  .superRefine(checkKeyFormat);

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
    breBKeyType: formData.get("breBKeyType"),
    breBKey: formData.get("breBKey"),
    holderName: formData.get("holderName"),
    holderDocType: formData.get("holderDocType"),
    holderDocNumber: formData.get("holderDocNumber"),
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

  revalidatePath("/accounts");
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

  revalidatePath("/accounts");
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

  revalidatePath("/accounts");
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

  revalidatePath("/accounts");
  timer.end();
  return { success: true, message: `${translations.messages.deleted}.` };
}
