"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import {
  createContribution,
  updateContribution,
  deleteContribution,
  getContributionById,
} from "@/lib/database/contributions";
import { translations } from "@/lib/translations";
import { logger } from "@/lib/logger";
import { checkAdminAccess } from "./helpers";
import { getReceivingAccountById } from "@/lib/database/receiving-accounts";
import {
  ThirdPartyReceiptSchema,
  ThirdPartyReceiptData,
  readThirdPartyFormData,
  hasThirdPartyData,
} from "@/lib/third-party-receipt";

const ContributionSchema = z.object({
  lotId: z.string().min(1, translations.errors.lotRequired),
  type: z.enum(["maintenance", "works", "others"], {
    message: translations.errors.typeRequired,
  }),
  amount: z.coerce.number().min(0, translations.errors.amountPositive),
  date: z.string().min(1, translations.errors.dateValid),
  description: z.string().optional(),
  receiptNumber: z.string().optional(),
  receiptFileId: z.string().nullable().optional(),
  receiptFileUrl: z.string().nullable().optional(),
  receiptFileName: z.string().nullable().optional(),
});

const CreateContribution = ContributionSchema;
const UpdateContribution = ContributionSchema.extend({
  id: z.coerce.number().positive(translations.errors.required),
});

export type ContributionState = {
  errors?: Partial<Record<string, string[]>>;
  message?: string | null;
  success?: boolean;
};

type ReceiptValidation =
  | { success: true; data: ThirdPartyReceiptData }
  | { success: false; errors: Partial<Record<string, string[]>> };

/**
 * Validates the receipt fields and resolves the receiving account. Only
 * active accounts can be picked, except the one the contribution already
 * uses. Bank, last digits or Bre-B key (by transfer channel) and the
 * holder are copied from the account as a snapshot.
 */
async function validateReceipt(
  formData: FormData,
  currentAccountId: string | null = null
): Promise<ReceiptValidation> {
  const result = ThirdPartyReceiptSchema.safeParse(
    readThirdPartyFormData(formData)
  );
  if (!result.success) {
    return { success: false, errors: result.error.flatten().fieldErrors };
  }

  const { receivingAccountId, paymentMethod, transferChannel } = result.data;
  const account = receivingAccountId
    ? await getReceivingAccountById(receivingAccountId)
    : null;
  if (!account || (!account.active && account.id !== currentAccountId)) {
    return {
      success: false,
      errors: {
        receivingAccountId: [
          translations.thirdPartyReceipt.errors.receivingAccountInactive,
        ],
      },
    };
  }

  // The chosen channel must match what the account has registered
  if (transferChannel === "bre_b" && !account.breBKey) {
    return {
      success: false,
      errors: {
        transferChannel: [
          translations.thirdPartyReceipt.errors.accountWithoutBreBKey,
        ],
      },
    };
  }
  if (transferChannel === "bank_transfer" && !account.accountLast4) {
    return {
      success: false,
      errors: {
        transferChannel: [
          translations.thirdPartyReceipt.errors.accountWithoutNumber,
        ],
      },
    };
  }

  const isTransfer = paymentMethod === "transfer";
  return {
    success: true,
    data: {
      ...result.data,
      // Cash does not enter the account: only the holder is printed
      receivingBank: isTransfer ? account.bankName : null,
      accountLast4:
        transferChannel === "bank_transfer" ? account.accountLast4 : null,
      receivingBreBKey: transferChannel === "bre_b" ? account.breBKey : null,
      receivingHolderName: account.holderName,
      receivingHolderDocType: account.holderDocType,
      receivingHolderDocNumber: account.holderDocNumber,
    },
  };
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

  const rawData = {
    lotId: formData.get("lotId"),
    type: formData.get("type"),
    amount: formData.get("amount"),
    date: formData.get("date"),
    description: formData.get("description"),
    receiptNumber: formData.get("receiptNumber"),
    receiptFileId: formData.get("receiptFileId"),
    receiptFileUrl: formData.get("receiptFileUrl"),
    receiptFileName: formData.get("receiptFileName"),
  };

  const validatedFields = CreateContribution.safeParse(rawData);
  // Every new contribution needs its third-party receipt (DIAN evidence).
  const receipt = await validateReceipt(formData);

  if (!validatedFields.success || !receipt.success) {
    const errors = {
      ...(validatedFields.success
        ? {}
        : validatedFields.error.flatten().fieldErrors),
      ...(receipt.success ? {} : receipt.errors),
    };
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

  const {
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

  try {
    const result = await createContribution(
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
      receipt.data
    );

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

  revalidatePath("/income");
  revalidatePath("/accounts");
  revalidatePath("/accounts/receipts");
  revalidatePath("/");
  actionTimer.end();

  return { message: `${translations.messages.created}.`, success: true };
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
  // and optional (but validated) on contributions registered before.
  let receiptData: ThirdPartyReceiptData | undefined;
  if (existing.thirdPartyReceiptNumber || hasThirdPartyData(formData)) {
    const receipt = await validateReceipt(
      formData,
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
  } catch (error) {
    return {
      message: `${translations.errors.database}: Failed to update contribution.`,
      success: false,
    };
  }

  revalidatePath("/income");
  revalidatePath("/accounts");
  revalidatePath("/accounts/receipts");
  revalidatePath("/");
  return { message: `${translations.messages.updated}.`, success: true };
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

    revalidatePath("/income");
    revalidatePath("/accounts");
    revalidatePath("/accounts/receipts");
    revalidatePath("/");
    return { message: `${translations.messages.deleted}.`, success: true };
  } catch (error) {
    return {
      message: `${translations.errors.database}: Failed to delete contribution.`,
      success: false,
    };
  }
}
