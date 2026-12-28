import type { Prisma } from "@prisma/client";
import prisma from "@/lib/prisma";
import { createContributionWithReceipt } from "@/lib/database/contributions";
import {
  FieldErrors,
  ValidContribution,
  revalidateContributionPages,
  toContributionData,
  validateNewContribution,
} from "@/lib/services/contribution-service";
import {
  ValidExpense,
  revalidateExpensePages,
  toExpenseData,
  validateNewExpense,
} from "@/lib/services/expense-service";
import { PAYER_FORM_FIELDS, docTypeLabel } from "@/lib/third-party-receipt";
import { translations } from "@/lib/translations";
import { formatDateForStorage, parseLocalDate } from "@/lib/utils";
import { getAppOrigin } from "./config";
import {
  createConfirmationToken,
  isValidConfirmationToken,
} from "./confirmation";
import { todayInColombia } from "./queries";

const t = translations.mcp;

type PayerInput = Partial<Record<(typeof PAYER_FORM_FIELDS)[number], string>>;

export interface ContributionInput extends PayerInput {
  lotNumber?: string;
  type?: string;
  amount?: number;
  date?: string;
  description?: string;
  paymentMethod?: string;
  transferChannel?: string;
  paymentReference?: string;
  receivingAccountId?: string;
  /** Saves without the third party, to be completed later in the web app. */
  payerPending?: boolean;
}

export interface ExpenseInput {
  type?: string;
  amount?: number;
  date?: string;
  description?: string;
  category?: string;
  receiptNumber?: string;
}

export interface Confirmation {
  confirmationToken: string;
  allowDuplicate: boolean;
}

interface DuplicateRecord {
  id: number;
  date: string;
  amount: number;
  description: string;
  lotNumber?: string;
}

type Prepared =
  | { ready: false; errors: FieldErrors }
  | {
      ready: true;
      summary: Record<string, unknown>;
      warnings: string[];
      possibleDuplicates: DuplicateRecord[];
      confirmationToken: string;
    };

type Registered =
  | { status: "invalid"; errors: FieldErrors }
  | { status: "not_confirmed" }
  | { status: "duplicate"; possibleDuplicates: DuplicateRecord[] }
  | {
      status: "registered";
      alreadyRegistered: boolean;
      id: number;
      approvalStatus: string;
      receiptNumber?: string | null;
      url: string;
    };

class DuplicateError extends Error {
  constructor(readonly records: DuplicateRecord[]) {
    super("Possible duplicate");
  }
}

/** Accepts only real calendar dates, such as 2026-02-28 but not 2026-02-30. */
function isRealDate(date: string | undefined): date is string {
  return (
    !!date &&
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    formatDateForStorage(parseLocalDate(date)) === date
  );
}

/** Rules the web form enforces with its inputs: a real date and an amount. */
function checkAmountAndDate(input: {
  amount?: number;
  date?: string;
}): FieldErrors {
  return {
    ...(!input.amount && { amount: [t.amountRequired] }),
    ...(!isRealDate(input.date) && { date: [translations.errors.dateValid] }),
  };
}

function dateWarnings(date: string): string[] {
  return parseLocalDate(date) > todayInColombia() ? [t.futureDate] : [];
}

function dayRange(date: string) {
  const start = parseLocalDate(date);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { gte: start, lt: end };
}

/** Shows enough of a document to recognize it without disclosing it. */
export function maskDocument(
  type: string | null,
  number: string | null
): string {
  return `${docTypeLabel(type)} •••${(number ?? "").slice(-3)}`.trim();
}

// ---------------------------------------------------------------------------
// Contributions
// ---------------------------------------------------------------------------

async function validateContributionInput(input: ContributionInput) {
  const lotNumber = input.lotNumber?.trim();
  const lot = lotNumber
    ? await prisma.lot.findFirst({
        where: { lotNumber: { equals: lotNumber, mode: "insensitive" } },
      })
    : null;

  // The payer stored on the lot fills whatever was not given explicitly
  const payer = Object.fromEntries(
    PAYER_FORM_FIELDS.map((field) => [
      field,
      input[field] ?? lot?.[field] ?? "",
    ])
  );
  const { lotNumber: _lotNumber, ...rest } = input;
  const validated = await validateNewContribution({
    ...rest,
    ...payer,
    lotId: lot?.id ?? "",
    // The number on the proof of payment: the tables show `receiptNumber`,
    // and the DIAN receipt prints `paymentReference`.
    receiptNumber: input.paymentReference?.trim(),
  });

  const errors: FieldErrors = {
    ...(validated.success ? {} : validated.errors),
    ...checkAmountAndDate(input),
    ...(!lot && {
      lotNumber: [
        lotNumber ? t.lotNotFound(lotNumber) : translations.errors.lotRequired,
      ],
    }),
  };
  delete errors.lotId;
  if (!validated.success || !lot || Object.keys(errors).length > 0) {
    return { success: false as const, errors };
  }
  return { success: true as const, lot, data: validated.data };
}

async function findContributionDuplicates(
  db: Prisma.TransactionClient,
  { contribution, receipt }: ValidContribution
): Promise<DuplicateRecord[]> {
  const matches = await db.contribution.findMany({
    where: {
      OR: [
        {
          lotId: contribution.lotId,
          amount: contribution.amount,
          date: dayRange(contribution.date),
        },
        ...(receipt.paymentReference
          ? [
              {
                paymentReference: {
                  equals: receipt.paymentReference,
                  mode: "insensitive" as const,
                },
              },
              {
                receiptNumber: {
                  equals: receipt.paymentReference,
                  mode: "insensitive" as const,
                },
              },
            ]
          : []),
      ],
    },
    include: { lot: { select: { lotNumber: true } } },
    orderBy: { id: "desc" },
    take: 10,
  });
  return matches.map((c) => ({
    id: c.id,
    date: formatDateForStorage(c.date),
    amount: c.amount,
    description: c.description,
    lotNumber: c.lot.lotNumber,
  }));
}

export async function prepareContribution(
  actorEmail: string,
  input: ContributionInput
): Promise<Prepared> {
  const validated = await validateContributionInput(input);
  if (!validated.success) return { ready: false, errors: validated.errors };

  const { lot, data } = validated;
  const { contribution, receipt } = data;
  const payerPending = !receipt.payerDocNumber;
  const changesLotPayer =
    !payerPending &&
    PAYER_FORM_FIELDS.some(
      (field) => (receipt[field] ?? null) !== (lot[field] ?? null)
    );
  return {
    ready: true,
    summary: {
      lotNumber: lot.lotNumber,
      owner: lot.owner,
      type: contribution.type,
      amount: contribution.amount,
      date: contribution.date,
      description: contribution.description ?? "",
      payerPending,
      payerName: receipt.payerName,
      payerDocument: payerPending
        ? null
        : maskDocument(receipt.payerDocType, receipt.payerDocNumber),
      paymentMethod: receipt.paymentMethod,
      transferChannel: receipt.transferChannel,
      paymentReference: receipt.paymentReference,
      receivingBank: receipt.receivingBank,
      accountLast4: receipt.accountLast4,
      receivingBreBKey: receipt.receivingBreBKey,
      receivingHolderName: receipt.receivingHolderName,
    },
    warnings: [
      ...dateWarnings(contribution.date),
      ...(payerPending ? [t.payerPending] : []),
      ...(changesLotPayer ? [t.updatesLotPayer] : []),
    ],
    possibleDuplicates: await findContributionDuplicates(prisma, data),
    confirmationToken: createConfirmationToken(
      `create_contribution:${actorEmail}`,
      data
    ),
  };
}

export async function registerContribution(
  actorEmail: string,
  input: ContributionInput,
  confirmation: Confirmation
): Promise<Registered> {
  const validated = await validateContributionInput(input);
  if (!validated.success) {
    return { status: "invalid", errors: validated.errors };
  }
  const { lot, data } = validated;

  return register({
    actorEmail,
    tool: "create_contribution",
    recordType: "contribution",
    data,
    confirmation,
    url: `${getAppOrigin()}/income/${lot.id}`,
    findDuplicates: (tx) => findContributionDuplicates(tx, data),
    create: async (tx) =>
      (
        await createContributionWithReceipt(
          tx,
          toContributionData(data),
          data.receipt
        )
      ).id,
    load: async (id) => {
      const record = await prisma.contribution.findUnique({
        where: { id },
        select: { approvalStatus: true, thirdPartyReceiptNumber: true },
      });
      return (
        record && {
          approvalStatus: record.approvalStatus,
          receiptNumber: record.thirdPartyReceiptNumber,
        }
      );
    },
    revalidate: revalidateContributionPages,
  });
}

// ---------------------------------------------------------------------------
// Expenses
// ---------------------------------------------------------------------------

function validateExpenseInput(input: ExpenseInput) {
  const validated = validateNewExpense({ ...input });
  const errors: FieldErrors = {
    ...(validated.success ? {} : validated.errors),
    ...checkAmountAndDate(input),
    ...(!input.description?.trim() && {
      description: [t.descriptionRequired],
    }),
  };
  if (!validated.success || Object.keys(errors).length > 0) {
    return { success: false as const, errors };
  }
  return { success: true as const, data: validated.data };
}

async function findExpenseDuplicates(
  db: Prisma.TransactionClient,
  expense: ValidExpense
): Promise<DuplicateRecord[]> {
  return db.expense.findMany({
    where: { amount: expense.amount, date: expense.date },
    select: { id: true, date: true, amount: true, description: true },
    orderBy: { id: "desc" },
    take: 10,
  });
}

export async function prepareExpense(
  actorEmail: string,
  input: ExpenseInput
): Promise<Prepared> {
  const validated = validateExpenseInput(input);
  if (!validated.success) return { ready: false, errors: validated.errors };

  const { data } = validated;
  return {
    ready: true,
    summary: {
      type: data.type,
      amount: data.amount,
      date: data.date,
      description: data.description,
      category: data.category ?? "",
      receiptNumber: data.receiptNumber ?? "",
    },
    warnings: dateWarnings(data.date),
    possibleDuplicates: await findExpenseDuplicates(prisma, data),
    confirmationToken: createConfirmationToken(
      `create_expense:${actorEmail}`,
      data
    ),
  };
}

export async function registerExpense(
  actorEmail: string,
  input: ExpenseInput,
  confirmation: Confirmation
): Promise<Registered> {
  const validated = validateExpenseInput(input);
  if (!validated.success) {
    return { status: "invalid", errors: validated.errors };
  }
  const { data } = validated;

  return register({
    actorEmail,
    tool: "create_expense",
    recordType: "expense",
    data,
    confirmation,
    url: `${getAppOrigin()}/expenses`,
    findDuplicates: (tx) => findExpenseDuplicates(tx, data),
    create: async (tx) =>
      (await tx.expense.create({ data: toExpenseData(data) })).id,
    load: (id) =>
      prisma.expense.findUnique({
        where: { id },
        select: { approvalStatus: true },
      }),
    revalidate: revalidateExpensePages,
  });
}

// ---------------------------------------------------------------------------
// Shared registration
// ---------------------------------------------------------------------------

/**
 * Saves the record and its audit entry in one transaction. The entry holds
 * the unique confirmation token, so a retry finds the first record instead
 * of creating another one, even if both requests arrive at the same time.
 */
async function register(options: {
  actorEmail: string;
  tool: "create_contribution" | "create_expense";
  recordType: "contribution" | "expense";
  data: unknown;
  confirmation: Confirmation;
  url: string;
  findDuplicates: (tx: Prisma.TransactionClient) => Promise<DuplicateRecord[]>;
  create: (tx: Prisma.TransactionClient) => Promise<number>;
  load: (id: number) => Promise<{
    approvalStatus: string;
    receiptNumber?: string | null;
  } | null>;
  revalidate: () => void;
}): Promise<Registered> {
  const { actorEmail, tool, recordType } = options;
  const { confirmationToken, allowDuplicate } = options.confirmation;
  if (
    !isValidConfirmationToken(
      confirmationToken,
      `${tool}:${actorEmail}`,
      options.data
    )
  ) {
    return { status: "not_confirmed" };
  }

  const findPreviousId = async () =>
    (
      await prisma.mcpAuditLog.findUnique({
        where: { confirmationToken },
        select: { recordId: true },
      })
    )?.recordId ?? null;
  const registered = async (
    id: number,
    alreadyRegistered: boolean
  ): Promise<Registered> => ({
    status: "registered",
    alreadyRegistered,
    id,
    ...((await options.load(id)) ?? { approvalStatus: "deleted" }),
    url: options.url,
  });

  const previousId = await findPreviousId();
  if (previousId !== null) return registered(previousId, true);

  let id: number;
  try {
    id = await prisma.$transaction(async (tx) => {
      const duplicates = allowDuplicate ? [] : await options.findDuplicates(tx);
      if (duplicates.length > 0) throw new DuplicateError(duplicates);

      const recordId = await options.create(tx);
      await tx.mcpAuditLog.create({
        data: { actorEmail, tool, recordType, recordId, confirmationToken },
      });
      return recordId;
    });
  } catch (error) {
    // A simultaneous retry may have registered it first
    const winnerId = await findPreviousId();
    if (winnerId !== null) return registered(winnerId, true);
    if (error instanceof DuplicateError) {
      return { status: "duplicate", possibleDuplicates: error.records };
    }
    throw error;
  }

  options.revalidate();
  return registered(id, false);
}
