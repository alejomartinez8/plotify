import { randomUUID } from "node:crypto";
import prisma from "@/lib/prisma";
import { revalidateContributionPages } from "@/lib/services/contribution-service";
import { revalidateExpensePages } from "@/lib/services/expense-service";

export const ATTACHABLE_KINDS = ["contribution", "expense"] as const;

interface RecordRef {
  kind: (typeof ATTACHABLE_KINDS)[number];
  recordId: number;
}

export interface AttachmentInput extends RecordRef {
  driveFileId: string;
  fileName: string;
}

export interface ReceiptNumberInput extends RecordRef {
  receiptNumber: string;
}

type ReceiptFields = {
  receiptFileId?: string;
  receiptFileUrl?: string;
  receiptFileName?: string;
  receiptNumber?: string;
};

/** Same address the web app stores for the files it uploads. */
const driveFileUrl = (id: string) =>
  `https://drive.google.com/uc?export=view&id=${id}`;

const isEmpty = (
  field: "receiptFileId" | "receiptFileUrl" | "receiptNumber"
) => ({
  OR: [{ [field]: null }, { [field]: "" }],
});

/**
 * Fills receipt fields of a record that has none, and logs who did it. The
 * check and the write are one statement, so two requests cannot both win.
 * Returns false when the record does not exist or already has a value.
 */
async function fillEmpty(
  actorEmail: string,
  tool: string,
  { kind, recordId }: RecordRef,
  empty: Parameters<typeof isEmpty>[0][],
  data: ReceiptFields
): Promise<boolean> {
  const update = { where: { id: recordId, AND: empty.map(isEmpty) }, data };
  const filled = await prisma.$transaction(async (tx) => {
    const { count } =
      kind === "contribution"
        ? await tx.contribution.updateMany(update)
        : await tx.expense.updateMany(update);
    if (count === 0) return false;
    await tx.mcpAuditLog.create({
      data: {
        actorEmail,
        tool,
        recordType: kind,
        recordId,
        // Nothing to confirm here; the column only has to be unique
        confirmationToken: `${tool}:${randomUUID()}`,
      },
    });
    return true;
  });
  if (filled) {
    if (kind === "contribution") revalidateContributionPages();
    else revalidateExpensePages();
  }
  return filled;
}

function findReceipt({ kind, recordId }: RecordRef) {
  const query = {
    where: { id: recordId },
    select: { receiptFileId: true, receiptNumber: true },
  };
  return kind === "contribution"
    ? prisma.contribution.findUnique(query)
    : prisma.expense.findUnique(query);
}

type Attached =
  | { status: "attached"; alreadyAttached: boolean; fileUrl: string }
  | { status: "not_found" }
  | { status: "has_file" };

/**
 * Links a file that Claude already uploaded to Drive to a record that has
 * none. It never replaces a file: that is only possible in the web app.
 */
export async function attachReceiptFile(
  actorEmail: string,
  input: AttachmentInput
): Promise<Attached> {
  const { driveFileId, fileName } = input;
  const fileUrl = driveFileUrl(driveFileId);
  const filled = await fillEmpty(
    actorEmail,
    "attach_receipt_file",
    input,
    ["receiptFileId", "receiptFileUrl"],
    {
      receiptFileId: driveFileId,
      receiptFileUrl: fileUrl,
      receiptFileName: fileName,
    }
  );
  if (filled) return { status: "attached", alreadyAttached: false, fileUrl };

  const record = await findReceipt(input);
  if (!record) return { status: "not_found" };
  return record.receiptFileId === driveFileId
    ? { status: "attached", alreadyAttached: true, fileUrl }
    : { status: "has_file" };
}

type NumberSet =
  | { status: "saved"; alreadySaved: boolean; receiptNumber: string }
  | { status: "not_found" }
  | { status: "has_number"; receiptNumber: string | null };

/** Saves the number printed on the receipt of a record that has none. */
export async function setReceiptNumber(
  actorEmail: string,
  input: ReceiptNumberInput
): Promise<NumberSet> {
  const { receiptNumber } = input;
  const filled = await fillEmpty(
    actorEmail,
    "set_receipt_number",
    input,
    ["receiptNumber"],
    { receiptNumber }
  );
  if (filled) return { status: "saved", alreadySaved: false, receiptNumber };

  const record = await findReceipt(input);
  if (!record) return { status: "not_found" };
  return record.receiptNumber === receiptNumber
    ? { status: "saved", alreadySaved: true, receiptNumber }
    : { status: "has_number", receiptNumber: record.receiptNumber };
}
