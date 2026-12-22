import { z } from "zod";
import { revalidatePath } from "next/cache";
import {
  NewContributionData,
  createContribution,
} from "@/lib/database/contributions";
import { getReceivingAccountById } from "@/lib/database/receiving-accounts";
import {
  ThirdPartyReceiptData,
  ThirdPartyReceiptSchema,
} from "@/lib/third-party-receipt";
import { translations } from "@/lib/translations";
import { Contribution } from "@/types/contributions.types";

export const ContributionSchema = z.object({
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

export type FieldErrors = Partial<Record<string, string[]>>;

type Validation<T> =
  | { success: true; data: T }
  | { success: false; errors: FieldErrors };

export interface ValidContribution {
  contribution: z.infer<typeof ContributionSchema>;
  receipt: ThirdPartyReceiptData;
}

/**
 * Validates the receipt fields and resolves the receiving account. Only
 * active accounts can be picked, except the one the contribution already
 * uses. Bank, last digits or Bre-B key (by transfer channel) and the
 * holder are copied from the account as a snapshot.
 */
export async function validateReceipt(
  input: Record<string, unknown>,
  currentAccountId: string | null = null
): Promise<Validation<ThirdPartyReceiptData>> {
  const result = ThirdPartyReceiptSchema.safeParse(input);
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

/**
 * Checks everything a new contribution needs, without saving it. Every new
 * contribution needs its third-party receipt (DIAN evidence).
 */
export async function validateNewContribution(
  input: Record<string, unknown>
): Promise<Validation<ValidContribution>> {
  const contribution = ContributionSchema.safeParse(input);
  const receipt = await validateReceipt(input);

  if (!contribution.success || !receipt.success) {
    return {
      success: false,
      errors: {
        ...(contribution.success
          ? {}
          : contribution.error.flatten().fieldErrors),
        ...(receipt.success ? {} : receipt.errors),
      },
    };
  }
  return {
    success: true,
    data: { contribution: contribution.data, receipt: receipt.data },
  };
}

/** Validated contribution as it is stored, with empty optional fields. */
export function toContributionData({
  contribution,
}: ValidContribution): NewContributionData {
  return {
    lotId: contribution.lotId,
    type: contribution.type,
    amount: contribution.amount,
    date: contribution.date,
    description: contribution.description || "",
    receiptNumber: contribution.receiptNumber || null,
    receiptFileId: contribution.receiptFileId || null,
    receiptFileUrl: contribution.receiptFileUrl || null,
    receiptFileName: contribution.receiptFileName || null,
  };
}

/** Saves a validated contribution as pending. Returns null on failure. */
export async function saveNewContribution(
  valid: ValidContribution
): Promise<Contribution | null> {
  return createContribution(toContributionData(valid), valid.receipt);
}

/** Refreshes every page that shows contributions. */
export function revalidateContributionPages(): void {
  revalidatePath("/income");
  revalidatePath("/accounts");
  revalidatePath("/accounts/receipts");
  revalidatePath("/");
}
