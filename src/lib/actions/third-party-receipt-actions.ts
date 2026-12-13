"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import {
  attachSignedReceipt,
  getContributionById,
  getContributionsWithReceipts,
  markReceiptSent,
} from "@/lib/database/contributions";
import { buildReceiptsCsv, isReceiptStatus } from "@/lib/third-party-receipt";
import { formatDateForStorage } from "@/lib/utils";
import { translations } from "@/lib/translations";
import { logger } from "@/lib/logger";
import { checkAdminAccess } from "./helpers";

const t = translations.thirdPartyReceipt;

export type ReceiptActionResult = {
  success: boolean;
  message?: string | null;
};

function revalidateReceiptPages() {
  revalidatePath("/income");
  revalidatePath("/accounts");
  revalidatePath("/accounts/receipts");
}

/** Called after the receipt PDF is shared or downloaded. */
export async function markReceiptSentAction(
  id: number
): Promise<ReceiptActionResult> {
  const actionTimer = logger.timer("Mark Receipt Sent Action");
  const adminError = await checkAdminAccess<ReceiptActionResult>(
    actionTimer,
    translations.errors.access.noPermission
  );
  if (adminError) return adminError;

  try {
    const changed = await markReceiptSent(id);
    if (changed) revalidateReceiptPages();
    actionTimer.end();
    return { success: true };
  } catch (error) {
    logger.error(
      "Failed to mark receipt as sent",
      error instanceof Error ? error : new Error(String(error)),
      { component: "markReceiptSentAction", id }
    );
    actionTimer.end();
    return { success: false, message: translations.errors.database };
  }
}

const SignedReceiptSchema = z.object({
  id: z.number().int().positive(),
  fileId: z.string().min(1, t.errors.fileRequired),
  fileUrl: z.string().url(t.errors.fileRequired),
  fileName: z.string().min(1, t.errors.fileRequired),
});

/** Stores the receipt signed by the payer and marks it as "signed". */
export async function attachSignedReceiptAction(input: {
  id: number;
  fileId: string;
  fileUrl: string;
  fileName: string;
}): Promise<ReceiptActionResult> {
  const actionTimer = logger.timer("Attach Signed Receipt Action");
  const adminError = await checkAdminAccess<ReceiptActionResult>(
    actionTimer,
    translations.errors.access.noPermission
  );
  if (adminError) return adminError;

  const validated = SignedReceiptSchema.safeParse(input);
  if (!validated.success) {
    actionTimer.end();
    return { success: false, message: t.errors.fileRequired };
  }

  const { id, ...file } = validated.data;

  try {
    const existing = await getContributionById(id);
    if (!existing?.thirdPartyReceiptNumber) {
      actionTimer.end();
      return { success: false, message: t.errors.receiptNotFound };
    }

    await attachSignedReceipt(id, file);
    revalidateReceiptPages();
    actionTimer.end();
    return { success: true, message: `${translations.messages.updated}.` };
  } catch (error) {
    logger.error(
      "Failed to attach signed receipt",
      error instanceof Error ? error : new Error(String(error)),
      { component: "attachSignedReceiptAction", id }
    );
    actionTimer.end();
    return { success: false, message: translations.errors.database };
  }
}

const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .nullable()
  .optional();

const ExportFiltersSchema = z
  .object({
    from: dateString,
    to: dateString,
    status: z.string().nullable().optional(),
    receivingAccountId: z.string().min(1).nullable().optional(),
  })
  .refine((f) => !f.from || !f.to || f.from <= f.to, {
    message: t.errors.dateRangeInvalid,
  });

/** CSV with the fields needed for exógena format 1647. */
export async function exportReceiptsAction(filters: {
  from?: string | null;
  to?: string | null;
  status?: string | null;
  receivingAccountId?: string | null;
}): Promise<{
  success: boolean;
  data?: string;
  filename?: string;
  error?: string;
}> {
  const actionTimer = logger.timer("Export Receipts Action");
  const adminError = await checkAdminAccess<{
    success: boolean;
    message?: string | null;
  }>(actionTimer, translations.errors.access.noPermission);
  if (adminError) {
    return { success: false, error: adminError.message ?? undefined };
  }

  const validated = ExportFiltersSchema.safeParse(filters);
  if (!validated.success) {
    actionTimer.end();
    return { success: false, error: t.errors.dateRangeInvalid };
  }

  const { from, to, status, receivingAccountId } = validated.data;

  try {
    const contributions = await getContributionsWithReceipts({
      from,
      to,
      status: isReceiptStatus(status) ? status : null,
      receivingAccountId: receivingAccountId ?? null,
    });

    const csv = buildReceiptsCsv(
      contributions.map((c) => ({
        date: formatDateForStorage(c.date),
        payerDocType: c.payerDocType ?? null,
        payerDocNumber: c.payerDocNumber ?? null,
        payerName: c.payerName ?? null,
        payerAddress: c.payerAddress ?? null,
        payerMunicipality: c.payerMunicipality ?? null,
        amount: c.amount,
        lotNumber: c.lot.lotNumber,
        receiptNumber: c.thirdPartyReceiptNumber ?? null,
        status: c.thirdPartyReceiptStatus ?? null,
      }))
    );

    const range = [from, to].filter(Boolean).join("_a_") || "todos";
    actionTimer.end();
    return {
      success: true,
      data: csv,
      filename: `recibos_terceros_${range}.csv`,
    };
  } catch (error) {
    logger.error(
      "Failed to export receipts",
      error instanceof Error ? error : new Error(String(error)),
      { component: "exportReceiptsAction" }
    );
    actionTimer.end();
    return { success: false, error: translations.errors.database };
  }
}
