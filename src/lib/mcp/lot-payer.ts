import { revalidatePath } from "next/cache";
import prisma from "@/lib/prisma";
import {
  LotPayerSchema,
  PAYER_FORM_FIELDS,
  docTypeLabel,
} from "@/lib/third-party-receipt";
import { translations } from "@/lib/translations";
import type { FieldErrors } from "@/lib/services/contribution-service";
import type { PayerFields } from "@/types/third-party-receipt.types";
import {
  createConfirmationToken,
  isValidConfirmationToken,
} from "./confirmation";
import { maskDocument } from "./registrations";

const t = translations.mcp;
const TOOL = "update_lot_payer";

type PayerField = (typeof PAYER_FORM_FIELDS)[number];

export type LotPayerInput = { lotNumber?: string } & Partial<
  Record<PayerField, string>
>;

/** What a receipt cannot be issued without. */
const RECEIPT_FIELDS: PayerField[] = [
  "payerDocType",
  "payerDocNumber",
  "payerName",
  "payerAddress",
  "payerMunicipality",
];

const pickPayer = (source: Record<PayerField, string | null>) =>
  Object.fromEntries(
    PAYER_FORM_FIELDS.map((field) => [field, source[field] ?? null])
  ) as Record<PayerField, string | null>;

/** Merges the given fields with the ones stored on the lot. */
async function resolveChange(input: LotPayerInput) {
  const lotNumber = input.lotNumber?.trim();
  const lot = lotNumber
    ? await prisma.lot.findFirst({
        where: { lotNumber: { equals: lotNumber, mode: "insensitive" } },
      })
    : null;
  if (!lot) {
    return {
      success: false as const,
      errors: {
        lotNumber: [
          lotNumber
            ? t.lotNotFound(lotNumber)
            : translations.errors.lotRequired,
        ],
      } as FieldErrors,
    };
  }

  const before = pickPayer(lot);
  const merged = LotPayerSchema.safeParse(
    // An empty value never clears a field: that is only done in the web app
    Object.fromEntries(
      PAYER_FORM_FIELDS.map((field) => [
        field,
        input[field]?.trim() || before[field] || "",
      ])
    )
  );
  if (!merged.success) {
    return {
      success: false as const,
      errors: merged.error.flatten().fieldErrors as FieldErrors,
    };
  }

  const after = pickPayer(merged.data);
  const changed = PAYER_FORM_FIELDS.filter(
    (field) => after[field] !== before[field]
  );
  if (changed.length === 0) {
    return {
      success: false as const,
      errors: { payer: [t.payerUnchanged] } as FieldErrors,
    };
  }
  return { success: true as const, lot, before, after, changed };
}

/** Shows the change without saving it. */
export async function prepareLotPayer(
  actorEmail: string,
  input: LotPayerInput
) {
  const change = await resolveChange(input);
  if (!change.success) return { ready: false as const, errors: change.errors };

  const { lot, before, after, changed } = change;
  const missing = RECEIPT_FIELDS.filter((field) => !after[field]);
  return {
    ready: true as const,
    lotNumber: lot.lotNumber,
    owner: lot.owner,
    changes: changed.map((field) => ({
      field,
      // The stored document is only hinted at; the new one came from the user
      before:
        field === "payerDocNumber" && before[field]
          ? maskDocument(null, before[field])
          : field === "payerDocType" && before[field]
            ? docTypeLabel(before[field])
            : before[field],
      after: after[field],
    })),
    missingForReceipt: missing,
    warnings: before.payerDocNumber ? [t.replacesLotPayer] : [],
    confirmationToken: createConfirmationToken(`${TOOL}:${actorEmail}`, {
      lotId: lot.id,
      before,
      after,
    }),
  };
}

type Updated =
  | { status: "invalid"; errors: FieldErrors }
  | { status: "not_confirmed" }
  | { status: "updated"; alreadyUpdated: boolean; lotNumber: string };

/**
 * Saves a change that was prepared. It refuses if the lot changed in the
 * meantime, because the confirmation covered the previous values too.
 */
export async function updateLotPayer(
  actorEmail: string,
  input: LotPayerInput,
  confirmationToken: string
): Promise<Updated> {
  const wasSaved = async () =>
    (await prisma.mcpAuditLog.findUnique({
      where: { confirmationToken },
      select: { actorEmail: true },
    })) !== null;
  const updated = (alreadyUpdated: boolean): Updated => ({
    status: "updated",
    alreadyUpdated,
    lotNumber: input.lotNumber?.trim() ?? "",
  });

  // After saving, the lot no longer matches what was signed
  if (await wasSaved()) return updated(true);

  const change = await resolveChange(input);
  if (!change.success) return { status: "invalid", errors: change.errors };
  const { lot, before, after } = change;
  if (
    !isValidConfirmationToken(confirmationToken, `${TOOL}:${actorEmail}`, {
      lotId: lot.id,
      before,
      after,
    })
  ) {
    return { status: "not_confirmed" };
  }

  let saved: boolean;
  try {
    saved = await prisma.$transaction(async (tx) => {
      const { count } = await tx.lot.updateMany({
        where: { id: lot.id, ...before },
        data: after satisfies Record<keyof PayerFields, string | null>,
      });
      if (count === 0) return false;
      await tx.mcpAuditLog.create({
        data: {
          actorEmail,
          tool: TOOL,
          recordType: "lot",
          lotId: lot.id,
          confirmationToken,
        },
      });
      return true;
    });
  } catch (error) {
    if (await wasSaved()) return updated(true);
    throw error;
  }
  if (!saved) {
    return (await wasSaved()) ? updated(true) : { status: "not_confirmed" };
  }

  revalidatePath("/lots");
  revalidatePath("/");
  return updated(false);
}
