import { randomUUID } from "node:crypto";
import prisma from "@/lib/prisma";
import { revalidateContributionPages } from "@/lib/services/contribution-service";
import { revalidateExpensePages } from "@/lib/services/expense-service";

export const ATTACHABLE_KINDS = ["contribution", "expense"] as const;

export interface AttachmentInput {
  kind: (typeof ATTACHABLE_KINDS)[number];
  recordId: number;
  driveFileId: string;
  fileName: string;
}

type Attached =
  | { status: "attached"; alreadyAttached: boolean; fileUrl: string }
  | { status: "not_found" }
  | { status: "has_file" };

/** Same address the web app stores for the files it uploads. */
const driveFileUrl = (id: string) =>
  `https://drive.google.com/uc?export=view&id=${id}`;

/**
 * Links a file that Claude already uploaded to Drive to a record that has
 * none. It never replaces a file: that is only possible in the web app.
 */
export async function attachReceiptFile(
  actorEmail: string,
  { kind, recordId, driveFileId, fileName }: AttachmentInput
): Promise<Attached> {
  const fileUrl = driveFileUrl(driveFileId);
  // Checked and written in one statement, so two requests cannot both win
  const update = {
    where: { id: recordId, receiptFileId: null, receiptFileUrl: null },
    data: {
      receiptFileId: driveFileId,
      receiptFileUrl: fileUrl,
      receiptFileName: fileName,
    },
  };

  const attached = await prisma.$transaction(async (tx) => {
    const { count } =
      kind === "contribution"
        ? await tx.contribution.updateMany(update)
        : await tx.expense.updateMany(update);
    if (count === 0) return false;
    await tx.mcpAuditLog.create({
      data: {
        actorEmail,
        tool: "attach_receipt_file",
        recordType: kind,
        recordId,
        // Nothing to confirm here; the column only has to be unique
        confirmationToken: `attach:${randomUUID()}`,
      },
    });
    return true;
  });

  if (attached) {
    if (kind === "contribution") revalidateContributionPages();
    else revalidateExpensePages();
    return { status: "attached", alreadyAttached: false, fileUrl };
  }

  const find = { where: { id: recordId }, select: { receiptFileId: true } };
  const record =
    kind === "contribution"
      ? await prisma.contribution.findUnique(find)
      : await prisma.expense.findUnique(find);
  if (!record) return { status: "not_found" };
  return record.receiptFileId === driveFileId
    ? { status: "attached", alreadyAttached: true, fileUrl }
    : { status: "has_file" };
}
