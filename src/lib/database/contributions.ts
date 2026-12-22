import type {
  Contribution as PrismaContribution,
  Lot as PrismaLot,
  Prisma,
} from "@prisma/client";
import prisma from "@/lib/prisma";
import { Contribution, ContributionType } from "@/types/contributions.types";
import { ApprovalStatus } from "@/types/approvals.types";
import { ReceiptStatus } from "@/types/third-party-receipt.types";
import { formatDateForStorage, parseLocalDate } from "@/lib/utils";
import {
  formatReceiptNumber,
  pickPayerFields,
  ThirdPartyReceiptData,
} from "@/lib/third-party-receipt";

export function toContribution(contribution: PrismaContribution): Contribution {
  return {
    ...contribution,
    type: contribution.type as ContributionType,
    date: formatDateForStorage(contribution.date),
    approvalStatus: contribution.approvalStatus as ApprovalStatus,
    approvedAt: contribution.approvedAt
      ? contribution.approvedAt.toISOString()
      : null,
    signedReceiptAt: contribution.signedReceiptAt
      ? contribution.signedReceiptAt.toISOString()
      : null,
  };
}

/**
 * Reserves the next third-party receipt number for the given year inside a
 * transaction, so two contributions can never share a number.
 */
async function nextReceiptNumber(
  tx: Prisma.TransactionClient,
  year: number
): Promise<string> {
  const sequence = await tx.receiptSequence.upsert({
    where: { year },
    create: { year, lastNumber: 1 },
    update: { lastNumber: { increment: 1 } },
  });
  return formatReceiptNumber(year, sequence.lastNumber);
}

/**
 * Stores the receipt fields on the contribution. Once the third party is
 * known it also assigns the receipt number (if it has none yet) and
 * refreshes the lot's default payer, so the next contribution of the lot is
 * prefilled. While the payer is pending neither of those happens.
 */
async function saveReceiptData(
  tx: Prisma.TransactionClient,
  contribution: PrismaContribution,
  receipt: ThirdPartyReceiptData
): Promise<PrismaContribution> {
  let receiptNumber: string | null = null;
  if (receipt.payerDocNumber) {
    if (!contribution.thirdPartyReceiptNumber) {
      receiptNumber = await nextReceiptNumber(
        tx,
        contribution.date.getFullYear()
      );
    }
    await tx.lot.update({
      where: { id: contribution.lotId },
      data: pickPayerFields(receipt),
    });
  }
  return tx.contribution.update({
    where: { id: contribution.id },
    data: {
      ...receipt,
      ...(receiptNumber && {
        thirdPartyReceiptNumber: receiptNumber,
        thirdPartyReceiptStatus: "registered",
      }),
    },
  });
}

/**
 * Retrieves all contributions (income) from the database.
 *
 * @returns Array of all contributions ordered by ID (newest first)
 * @example
 * const contributions = await getContributions();
 */
export async function getContributions(): Promise<Contribution[]> {
  try {
    const contributions = await prisma.contribution.findMany({
      orderBy: {
        id: "desc",
      },
    });
    return contributions.map(toContribution);
  } catch (error) {
    console.error("Error fetching contributions:", error);
    return [];
  }
}

/**
 * Retrieves a single contribution by its ID.
 *
 * @param id - The unique identifier of the contribution
 * @returns Contribution object or null if not found
 * @example
 * const contribution = await getContributionById(123);
 */
export async function getContributionById(
  id: number
): Promise<Contribution | null> {
  try {
    const contribution = await prisma.contribution.findUnique({
      where: { id },
    });
    if (!contribution) return null;
    return toContribution(contribution);
  } catch (error) {
    console.error("Error fetching contribution by id:", error);
    return null;
  }
}

export interface NewContributionData {
  lotId: string;
  type: string;
  amount: number;
  date: string;
  description: string;
  receiptNumber?: string | null;
  receiptFileId?: string | null;
  receiptFileUrl?: string | null;
  receiptFileName?: string | null;
}

/**
 * Creates a contribution with its receipt data inside the caller's
 * transaction. Errors are thrown so the whole transaction rolls back.
 */
export async function createContributionWithReceipt(
  tx: Prisma.TransactionClient,
  data: NewContributionData,
  receipt: ThirdPartyReceiptData
): Promise<Contribution> {
  const date = parseLocalDate(data.date);
  const created = await tx.contribution.create({ data: { ...data, date } });
  return toContribution(await saveReceiptData(tx, created, receipt));
}

/**
 * Creates a new contribution (income) record.
 * Handles date parsing to avoid timezone issues.
 *
 * @param data - Contribution data including lot, type, amount, date, and optional receipt info
 * @returns Created contribution or null on error
 * @example
 * const contribution = await createContribution({
 *   lotId: "LOT-001",
 *   type: "maintenance",
 *   amount: 5000,
 *   date: "2024-01-15",
 *   description: "Monthly maintenance fee",
 *   receiptNumber: "REC-001"
 * });
 */
export async function createContribution(
  data: NewContributionData,
  receipt?: ThirdPartyReceiptData
): Promise<Contribution | null> {
  try {
    const date = parseLocalDate(data.date);

    if (!receipt) {
      const contribution = await prisma.contribution.create({
        data: { ...data, date },
      });
      return toContribution(contribution);
    }

    return await prisma.$transaction((tx) =>
      createContributionWithReceipt(tx, data, receipt)
    );
  } catch (error) {
    console.error("Error creating contribution:", error);
    return null;
  }
}

/**
 * Updates an existing contribution record.
 * Handles date parsing to avoid timezone issues.
 *
 * @param id - The unique identifier of the contribution to update
 * @param data - Updated contribution data (all fields optional)
 * @returns Updated contribution or null on error
 * @example
 * const updated = await updateContribution(123, {
 *   amount: 6000,
 *   description: "Updated maintenance fee"
 * });
 */
export async function updateContribution(
  id: number,
  data: {
    lotId?: string;
    type?: string;
    amount?: number;
    date?: string;
    description?: string;
    receiptNumber?: string | null;
    receiptFileId?: string | null;
    receiptFileUrl?: string | null;
    receiptFileName?: string | null;
  },
  receipt?: ThirdPartyReceiptData
): Promise<Contribution | null> {
  try {
    const updateData: Record<string, unknown> = { ...data };
    if (data.date) {
      updateData.date = parseLocalDate(data.date);
    }

    if (!receipt) {
      const contribution = await prisma.contribution.update({
        where: { id },
        data: updateData,
      });
      return toContribution(contribution);
    }

    // Contributions saved without a third party, or registered before
    // receipts existed, get their number when the payer is filled in.
    const contribution = await prisma.$transaction(async (tx) => {
      const updated = await tx.contribution.update({
        where: { id },
        data: updateData,
      });
      return saveReceiptData(tx, updated, receipt);
    });
    return toContribution(contribution);
  } catch (error) {
    console.error("Error updating contribution:", error);
    return null;
  }
}

/**
 * Deletes a contribution record from the database.
 *
 * @param id - The unique identifier of the contribution to delete
 * @returns true if successful, false on error
 * @example
 * const success = await deleteContribution(123);
 */
export async function deleteContribution(id: number): Promise<boolean> {
  try {
    await prisma.contribution.delete({
      where: { id },
    });
    return true;
  } catch (error) {
    console.error("Error deleting contribution:", error);
    return false;
  }
}

/**
 * Marks a contribution as approved by the Treasurer.
 * Writes an ApprovalHistory row in the same transaction as the update.
 *
 * @param id - The contribution to approve
 * @param treasurerEmail - Email of the treasurer approving it
 * @param note - Optional note explaining the approval
 */
export async function approveContribution(
  id: number,
  treasurerEmail: string,
  note?: string | null
): Promise<Contribution | null> {
  try {
    const [contribution] = await prisma.$transaction([
      prisma.contribution.update({
        where: { id },
        data: {
          approvalStatus: "approved",
          approvalNote: note || null,
          approvedBy: treasurerEmail,
          approvedAt: new Date(),
        },
      }),
      prisma.approvalHistory.create({
        data: {
          recordType: "contribution",
          recordId: id,
          action: "approved",
          treasurerEmail,
          note: note || null,
        },
      }),
    ]);
    return toContribution(contribution);
  } catch (error) {
    console.error("Error approving contribution:", error);
    return null;
  }
}

/**
 * Reverses a Treasurer's approval, sending the contribution back to
 * `pending`. Treasurer-exclusive: undoing a wrong approval is not the
 * same as Admin editing content (see docs/SPEC-TREASURER-ROLE.md, 7.2).
 *
 * @param id - The contribution to un-approve
 * @param treasurerEmail - Email of the treasurer un-approving it
 * @param note - Optional note explaining why
 */
export async function unapproveContribution(
  id: number,
  treasurerEmail: string,
  note?: string | null
): Promise<Contribution | null> {
  try {
    const [contribution] = await prisma.$transaction([
      prisma.contribution.update({
        where: { id },
        data: {
          approvalStatus: "pending",
          approvalNote: note || null,
          approvedBy: null,
          approvedAt: null,
        },
      }),
      prisma.approvalHistory.create({
        data: {
          recordType: "contribution",
          recordId: id,
          action: "unapproved",
          treasurerEmail,
          note: note || null,
        },
      }),
    ]);
    return toContribution(contribution);
  } catch (error) {
    console.error("Error unapproving contribution:", error);
    return null;
  }
}

/**
 * Retrieves all contributions for a specific lot.
 *
 * @param lotId - The unique identifier of the lot
 * @returns Array of contributions for the lot, ordered by ID (newest first)
 * @example
 * const lotContributions = await getContributionsByLot("LOT-001");
 */
export async function getContributionsByLot(
  lotId: string
): Promise<Contribution[]> {
  try {
    const contributions = await prisma.contribution.findMany({
      where: { lotId },
      orderBy: {
        id: "desc",
      },
    });
    return contributions.map(toContribution);
  } catch (error) {
    console.error("Error fetching contributions by lot:", error);
    return [];
  }
}

/**
 * Retrieves all contributions filtered by type.
 *
 * @param type - The contribution type (maintenance, works, or others)
 * @returns Array of contributions of the specified type, ordered by ID (newest first)
 * @example
 * const maintenanceContributions = await getContributionsByType("maintenance");
 */
export async function getContributionsByType(
  type: string
): Promise<Contribution[]> {
  try {
    const contributions = await prisma.contribution.findMany({
      where: { type },
      orderBy: {
        id: "desc",
      },
    });
    return contributions.map(toContribution);
  } catch (error) {
    console.error("Error fetching contributions by type:", error);
    return [];
  }
}

/**
 * Calculates the total income (sum of contributions) for a specific type.
 * Used by balance calculations to determine fund-specific income totals.
 *
 * @param type - The contribution type (maintenance, works, or others)
 * @returns Total amount of contributions for the specified type
 * @example
 * const maintenanceIncome = await getIncomeByType("maintenance");
 * // Returns: 50000
 */
export async function getIncomeByType(type: ContributionType): Promise<number> {
  try {
    const result = await prisma.contribution.aggregate({
      where: { type },
      _sum: {
        amount: true,
      },
    });
    return result._sum.amount || 0;
  } catch (error) {
    console.error(`Error calculating income for type ${type}:`, error);
    return 0;
  }
}

/**
 * Moves a receipt from "registered" to "receipt_sent" after it is shared.
 * A receipt that is already sent or signed is left untouched.
 *
 * @returns true when the status changed
 */
export async function markReceiptSent(id: number): Promise<boolean> {
  const result = await prisma.contribution.updateMany({
    where: { id, thirdPartyReceiptStatus: "registered" },
    data: { thirdPartyReceiptStatus: "receipt_sent" },
  });
  return result.count > 0;
}

/**
 * Stores the receipt signed by the payer (photo or PDF) and marks the
 * contribution as "signed".
 */
export async function attachSignedReceipt(
  id: number,
  file: { fileId: string; fileUrl: string; fileName: string }
): Promise<Contribution> {
  const contribution = await prisma.contribution.update({
    where: { id },
    data: {
      signedReceiptFileId: file.fileId,
      signedReceiptFileUrl: file.fileUrl,
      signedReceiptFileName: file.fileName,
      signedReceiptAt: new Date(),
      thirdPartyReceiptStatus: "signed",
    },
  });
  return toContribution(contribution);
}

export interface ReceiptFilters {
  from?: string | null;
  to?: string | null;
  status?: ReceiptStatus | null;
  /** Only transfers received in this account (cash never enters it). */
  receivingAccountId?: string | null;
}

// Cash is handed to the holder, so it never counts as received in an account
const NOT_CASH: Prisma.ContributionWhereInput = {
  OR: [{ paymentMethod: null }, { paymentMethod: { not: "cash" } }],
};

export type ContributionWithLot = Contribution & {
  lot: Pick<PrismaLot, "id" | "lotNumber" | "owner">;
};

/**
 * Contributions that carry a third-party receipt, filtered by reception
 * date range (inclusive) and receipt status. Newest first.
 */
export async function getContributionsWithReceipts(
  filters: ReceiptFilters = {}
): Promise<ContributionWithLot[]> {
  const date: Prisma.DateTimeFilter = {};
  if (filters.from) date.gte = parseLocalDate(filters.from);
  if (filters.to) {
    const to = parseLocalDate(filters.to);
    to.setDate(to.getDate() + 1);
    date.lt = to;
  }

  const contributions = await prisma.contribution.findMany({
    where: {
      thirdPartyReceiptNumber: { not: null },
      ...(filters.status && { thirdPartyReceiptStatus: filters.status }),
      ...((filters.from || filters.to) && { date }),
      ...(filters.receivingAccountId && {
        receivingAccountId: filters.receivingAccountId,
        ...NOT_CASH,
      }),
    },
    include: { lot: { select: { id: true, lotNumber: true, owner: true } } },
    orderBy: [{ date: "desc" }, { id: "desc" }],
  });

  return contributions.map(({ lot, ...contribution }) => ({
    ...toContribution(contribution),
    lot,
  }));
}

/** Contributions still waiting for their third party (see isPayerPending). */
export async function countPendingPayers(): Promise<number> {
  return prisma.contribution.count({
    where: { paymentMethod: { not: null }, thirdPartyReceiptNumber: null },
  });
}

/**
 * Transfers received in each account, keyed by account id, newest first,
 * including those whose third party is pending. Feeds the expandable rows
 * of the accounts table.
 */
export async function getReceiptsByAccount(): Promise<
  Record<string, ContributionWithLot[]>
> {
  const contributions = await prisma.contribution.findMany({
    where: {
      receivingAccountId: { not: null },
      ...NOT_CASH,
    },
    include: { lot: { select: { id: true, lotNumber: true, owner: true } } },
    orderBy: [{ date: "desc" }, { id: "desc" }],
  });

  const byAccount: Record<string, ContributionWithLot[]> = {};
  for (const { lot, ...contribution } of contributions) {
    const accountId = contribution.receivingAccountId!;
    (byAccount[accountId] ??= []).push({
      ...toContribution(contribution),
      lot,
    });
  }
  return byAccount;
}

/** A single contribution with its lot, for rendering the receipt PDF. */
export async function getContributionWithLot(
  id: number
): Promise<ContributionWithLot | null> {
  const contribution = await prisma.contribution.findUnique({
    where: { id },
    include: { lot: { select: { id: true, lotNumber: true, owner: true } } },
  });
  if (!contribution) return null;
  const { lot, ...rest } = contribution;
  return { ...toContribution(rest), lot };
}
