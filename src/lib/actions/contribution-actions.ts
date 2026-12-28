"use server";

import { z } from "zod";
import {
  updateContribution,
  deleteContribution,
  getContributionById,
} from "@/lib/database/contributions";
import { translations } from "@/lib/translations";
import { logger } from "@/lib/logger";
import { checkAdminAccess } from "./helpers";
import {
  ContributionSchema,
  FieldErrors,
  revalidateContributionPages,
  saveNewContribution,
  validateNewContribution,
  validateReceipt,
} from "@/lib/services/contribution-service";
import { emailReceipt } from "@/lib/services/receipt-email-service";
import { Contribution } from "@/types/contributions.types";
import {
  ThirdPartyReceiptData,
  readThirdPartyFormData,
  hasThirdPartyData,
  isPayerPending,
} from "@/lib/third-party-receipt";

const UpdateContribution = ContributionSchema.extend({
  id: z.coerce.number().positive(translations.errors.required),
});

export type ContributionState = {
  errors?: FieldErrors;
  message?: string | null;
  success?: boolean;
  /** Saved, but something the user should know about went wrong. */
  warning?: string;
};

/** Emails a newly numbered receipt; a failure never undoes the save. */
async function emailNewReceipt(
  contribution: Contribution
): Promise<Pick<ContributionState, "warning">> {
  if (!contribution.thirdPartyReceiptNumber) return {};
  const result = await emailReceipt(contribution.id);
  return result === "failed"
    ? { warning: translations.thirdPartyReceipt.receiptEmail.failed }
    : {};
}

export async function createContributionAction(
  prevState: ContributionState,
  formData: FormData
): Promise<ContributionState> {
  const actionTimer = logger.timer("Create Contribution Action");

  const adminError = await checkAdminAccess<ContributionState>(
    actionTimer,
    "Admin access required to create contributions"
  );
  if (adminError) return adminError;

  const validated = await validateNewContribution({
    ...readThirdPartyFormData(formData),
    payerPending: formData.get("payerPending") === "on",
    lotId: formData.get("lotId"),
    type: formData.get("type"),
    amount: formData.get("amount"),
    date: formData.get("date"),
    description: formData.get("description"),
    receiptNumber: formData.get("receiptNumber"),
    receiptFileId: formData.get("receiptFileId"),
    receiptFileUrl: formData.get("receiptFileUrl"),
    receiptFileName: formData.get("receiptFileName"),
  });

  if (!validated.success) {
    const { errors } = validated;
    logger.error(
      "Contribution validation failed",
      new Error("Validation error"),
      { component: "createContributionAction", errors }
    );

    actionTimer.end();
    return {
      errors,
      message: `${translations.errors.missingFields}. Failed to create contribution.`,
      success: false,
    };
  }

  let saved: Contribution;
  try {
    const result = await saveNewContribution(validated.data);

    if (!result) {
      logger.error(
        "Database operation failed",
        new Error("Create contribution returned null"),
        {
          component: "createContributionAction",
        }
      );
      actionTimer.end();
      return {
        message: "Database Error: Failed to create contribution.",
        success: false,
      };
    }
    saved = result;
  } catch (error) {
    const errorInstance =
      error instanceof Error ? error : new Error(String(error));
    logger.error("Database error during contribution creation", errorInstance, {
      component: "createContributionAction",
    });
    actionTimer.end();
    return {
      message: `${translations.errors.database}: Failed to create contribution.`,
      success: false,
    };
  }

  const emailed = await emailNewReceipt(saved);
  revalidateContributionPages();
  actionTimer.end();

  return {
    message: `${translations.messages.created}.`,
    success: true,
    ...emailed,
  };
}

export async function updateContributionAction(
  prevState: ContributionState,
  formData: FormData
): Promise<ContributionState> {
  const actionTimer = logger.timer("Update Contribution Action");

  const adminError = await checkAdminAccess<ContributionState>(
    actionTimer,
    "Admin access required to update contributions"
  );
  if (adminError) return adminError;

  const validatedFields = UpdateContribution.safeParse({
    id: formData.get("id"),
    lotId: formData.get("lotId"),
    type: formData.get("type"),
    amount: formData.get("amount"),
    date: formData.get("date"),
    description: formData.get("description"),
    receiptNumber: formData.get("receiptNumber"),
    receiptFileId: formData.get("receiptFileId"),
    receiptFileUrl: formData.get("receiptFileUrl"),
    receiptFileName: formData.get("receiptFileName"),
  });

  if (!validatedFields.success) {
    return {
      errors: validatedFields.error.flatten().fieldErrors,
      message: `${translations.errors.missingFields}. Failed to update contribution.`,
      success: false,
    };
  }

  const {
    id,
    lotId,
    type,
    amount,
    date,
    description,
    receiptNumber,
    receiptFileId,
    receiptFileUrl,
    receiptFileName,
  } = validatedFields.data;

  const existing = await getContributionById(id);
  if (!existing) {
    return {
      message: `${translations.errors.database}: Failed to update contribution.`,
      success: false,
    };
  }

  // Once approved, only lotId and description may change — amount/type/date
  // are certified by the Treasurer and locked for everyone, including Admin.
  // See docs/SPEC-TREASURER-ROLE.md, 7 and 8.
  // Receipt data is required once the contribution has a receipt number,
  // and optional (but validated) on contributions registered before. The
  // third party can stay pending only until the receipt gets its number.
  let receiptData: ThirdPartyReceiptData | undefined;
  if (existing.thirdPartyReceiptNumber || hasThirdPartyData(formData)) {
    const receipt = await validateReceipt(
      {
        ...readThirdPartyFormData(formData),
        payerPending:
          !existing.thirdPartyReceiptNumber &&
          formData.get("payerPending") === "on",
      },
      existing.receivingAccountId ?? null
    );
    if (!receipt.success) {
      return {
        errors: receipt.errors,
        message: `${translations.errors.missingFields}. Failed to update contribution.`,
        success: false,
      };
    }
    receiptData = receipt.data;
  }

  if (
    existing.approvalStatus === "approved" &&
    (amount !== existing.amount ||
      type !== existing.type ||
      date !== existing.date)
  ) {
    return {
      message: translations.errors.cannotEditApprovedField,
      success: false,
    };
  }

  let updated: Contribution;
  try {
    const result = await updateContribution(
      id,
      {
        lotId,
        type,
        amount,
        date,
        description: description || "",
        receiptNumber: receiptNumber || null,
        receiptFileId: receiptFileId || null,
        receiptFileUrl: receiptFileUrl || null,
        receiptFileName: receiptFileName || null,
      },
      receiptData
    );

    if (!result) {
      return {
        message: "Database Error: Failed to update contribution.",
        success: false,
      };
    }
    updated = result;
  } catch (error) {
    return {
      message: `${translations.errors.database}: Failed to update contribution.`,
      success: false,
    };
  }

  // Only when this edit completed a pending third party: other edits, and
  // contributions from before receipts existed, never email anyone.
  const emailed = isPayerPending(existing)
    ? await emailNewReceipt(updated)
    : {};
  revalidateContributionPages();
  return {
    message: `${translations.messages.updated}.`,
    success: true,
    ...emailed,
  };
}

export async function deleteContributionAction(id: number) {
  const actionTimer = logger.timer("Delete Contribution Action");

  const adminError = await checkAdminAccess<ContributionState>(
    actionTimer,
    "Admin access required to delete contributions"
  );
  if (adminError) return adminError;

  const existing = await getContributionById(id);
  if (existing?.approvalStatus === "approved") {
    actionTimer.end();
    return {
      message: translations.errors.cannotDeleteApproved,
      success: false,
    };
  }

  try {
    const result = await deleteContribution(id);

    if (!result) {
      return {
        message: `${translations.errors.database}: Failed to delete contribution.`,
        success: false,
      };
    }

    revalidateContributionPages();
    return { message: `${translations.messages.deleted}.`, success: true };
  } catch (error) {
    return {
      message: `${translations.errors.database}: Failed to delete contribution.`,
      success: false,
    };
  }
}
