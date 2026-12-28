import prisma from "@/lib/prisma";
import { toContribution } from "@/lib/database/contributions";
import { toLot } from "@/lib/database/lots";
import { toQuotaConfig } from "@/lib/database/quotas";
import {
  buildQuotaBreakdown,
  calculateLotDebtDetail,
  calculateSimpleLotBalances,
  formatDateForStorage,
} from "@/lib/utils";
import {
  filterReportByYear,
  generateLotReport,
  generateWhatsAppReport,
} from "@/lib/whatsapp-reports";
import { ContributionType } from "@/types/contributions.types";

/**
 * Read queries for the MCP tools. Unlike `src/lib/database`, which returns
 * empty lists or zeros when the database fails, these let the error through:
 * Claude must never report a failed query as a zero balance or "no debt".
 */

export const RECORD_KINDS = [
  "contribution",
  "expense",
  "other_income",
] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

const FUNDS: ContributionType[] = ["maintenance", "works", "others"];

/** The date in Colombia; the server runs in UTC, which is a day ahead at night. */
export function todayInColombia(now: Date = new Date()): Date {
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
  })
    .format(now)
    .split("-")
    .map(Number);
  return new Date(year, month - 1, day);
}

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

async function loadLotBalances() {
  const [lots, contributions, quotas] = await Promise.all([
    prisma.lot.findMany({ orderBy: { lotNumber: "asc" } }),
    prisma.contribution.findMany(),
    prisma.quotaConfig.findMany(),
  ]);
  return calculateSimpleLotBalances(
    lots.map(toLot),
    contributions.map(toContribution),
    quotas.map(toQuotaConfig)
  );
}

export async function searchLots(query: string) {
  const text = normalize(query);
  const balances = await loadLotBalances();
  return balances
    .filter(
      (lot) =>
        normalize(lot.lotNumber).includes(text) ||
        normalize(lot.owner).includes(text)
    )
    .sort((a, b) =>
      a.lotNumber.localeCompare(b.lotNumber, undefined, { numeric: true })
    )
    .map(({ lotNumber, owner, status, outstandingBalance }) => ({
      lotNumber,
      owner,
      status,
      outstandingBalance,
    }));
}

async function loadLot(lotNumber: string) {
  const [record, quotaRecords] = await Promise.all([
    prisma.lot.findFirst({
      where: { lotNumber: { equals: lotNumber.trim(), mode: "insensitive" } },
      include: { contributions: { orderBy: { date: "desc" } } },
    }),
    prisma.quotaConfig.findMany({
      orderBy: [{ dueDate: "asc" }, { quotaType: "asc" }],
    }),
  ]);
  if (!record) return null;

  const contributions = record.contributions.map(toContribution);
  const lot = { ...toLot(record), contributions };
  const quotas = quotaRecords.map(toQuotaConfig);
  const debt = calculateLotDebtDetail(lot, quotas);
  if (!debt) return null;
  return {
    lot,
    debt,
    quotas: buildQuotaBreakdown(quotas, contributions, lot),
  };
}

/** Debt, quotas and payments of a lot, or null when it does not exist. */
export async function getLotStatement(lotNumber: string) {
  const data = await loadLot(lotNumber);
  if (!data) return null;
  const { lot, debt, quotas } = data;
  return {
    lotNumber: lot.lotNumber,
    owner: lot.owner,
    stage: lot.stage,
    status: debt.status,
    outstandingBalance: debt.outstandingBalance,
    maintenanceDebt: debt.maintenanceDebt,
    worksDebt: debt.worksDebt,
    totalContributions: debt.totalContributions,
    quotas: quotas.map(({ label, quotaType, amount, paidAmount, status }) => ({
      label,
      quotaType,
      amount,
      paidAmount,
      status,
    })),
    payments: lot.contributions.map((c) => ({
      id: c.id,
      date: c.date,
      type: c.type,
      amount: c.amount,
      description: c.description,
      approvalStatus: c.approvalStatus,
      receiptNumber: c.receiptNumber,
      hasReceiptFile: Boolean(c.receiptFileId || c.receiptFileUrl),
    })),
  };
}

type FundTotals = { type: string; _sum: { amount: number | null } }[];
const sumFor = (rows: FundTotals, type: string) =>
  rows.find((row) => row.type === type)?._sum.amount ?? 0;

/** Income, expenses and balance per fund, as shown on the dashboard. */
export async function getFundBalances() {
  const [contributions, otherIncome, expenses, allExpenses] = await Promise.all(
    [
      prisma.contribution.groupBy({ by: ["type"], _sum: { amount: true } }),
      prisma.otherIncome.groupBy({ by: ["type"], _sum: { amount: true } }),
      prisma.expense.groupBy({ by: ["type"], _sum: { amount: true } }),
      prisma.expense.aggregate({ _sum: { amount: true } }),
    ]
  );

  const [maintenance, works, others] = FUNDS.map((type) => {
    const income = sumFor(contributions, type) + sumFor(otherIncome, type);
    const spent = sumFor(expenses, type);
    return { income, expenses: spent, balance: income - spent };
  });
  const income = maintenance.income + works.income + others.income;
  const spent = allExpenses._sum.amount ?? 0;
  return {
    maintenance,
    works,
    others,
    consolidated: { income, expenses: spent, balance: income - spent },
  };
}

interface ListedRecord {
  kind: RecordKind;
  id: number;
  date: string;
  type: string;
  amount: number;
  description: string;
  lotNumber?: string;
  owner?: string;
  category?: string;
  paymentReference?: string | null;
}

async function loadRecords(
  kinds: readonly RecordKind[],
  where: {
    approvalStatus?: string;
    receiptFileId?: null;
    receiptFileUrl?: null;
  } = {}
): Promise<ListedRecord[]> {
  const [contributions, expenses, otherIncomes] = await Promise.all([
    kinds.includes("contribution")
      ? prisma.contribution.findMany({
          where,
          include: { lot: { select: { lotNumber: true, owner: true } } },
        })
      : [],
    kinds.includes("expense") ? prisma.expense.findMany({ where }) : [],
    kinds.includes("other_income")
      ? prisma.otherIncome.findMany({ where })
      : [],
  ]);

  const common = (record: {
    id: number;
    date: Date | string;
    type: string;
    amount: number;
    description: string;
  }) => ({
    id: record.id,
    date: formatDateForStorage(record.date),
    type: record.type,
    amount: record.amount,
    description: record.description,
  });

  return [
    ...contributions.map((c) => ({
      kind: "contribution" as const,
      ...common(c),
      lotNumber: c.lot.lotNumber,
      owner: c.lot.owner,
      paymentReference: c.paymentReference,
    })),
    ...expenses.map((e) => ({
      kind: "expense" as const,
      ...common(e),
      category: e.category,
    })),
    ...otherIncomes.map((o) => ({
      kind: "other_income" as const,
      ...common(o),
    })),
  ].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
}

/** Newest records first, with the totals of the whole list, not the page. */
function page(records: ListedRecord[], limit: number) {
  return {
    total: records.length,
    totalAmount: records.reduce((sum, record) => sum + record.amount, 0),
    shown: Math.min(records.length, limit),
    records: records.slice(0, limit),
  };
}

export async function listPending(kinds: readonly RecordKind[], limit: number) {
  return page(await loadRecords(kinds, { approvalStatus: "pending" }), limit);
}

export async function listMissingFiles(
  kinds: readonly RecordKind[],
  limit: number
) {
  return page(
    await loadRecords(kinds, { receiptFileId: null, receiptFileUrl: null }),
    limit
  );
}

/**
 * Groups of records that may have been registered twice: the same payment
 * reference, or the same lot (type for expenses), amount and date.
 */
export async function listPossibleDuplicates(limit: number) {
  const records = await loadRecords(["contribution", "expense"]);
  const groups = new Map<string, ListedRecord[]>();
  const add = (key: string, record: ListedRecord) =>
    groups.set(key, [...(groups.get(key) ?? []), record]);

  for (const record of records) {
    const reference = record.paymentReference?.trim().toLowerCase();
    if (reference) add(`reference|${reference}`, record);
    add(
      `match|${record.kind}|${record.lotNumber ?? record.type}|${record.amount}|${record.date}`,
      record
    );
  }

  // Records that match by both rules would otherwise be listed twice
  const seen = new Set<string>();
  const duplicates = Array.from(groups)
    .filter(([, group]) => group.length > 1)
    .filter(([, group]) => {
      const ids = group.map((r) => `${r.kind}:${r.id}`).join(",");
      return !seen.has(ids) && seen.add(ids);
    })
    .map(([key, group]) => ({
      reason: key.startsWith("reference|")
        ? ("same_payment_reference" as const)
        : group[0].kind === "contribution"
          ? ("same_lot_amount_date" as const)
          : ("same_type_amount_date" as const),
      records: group,
    }));

  return {
    total: duplicates.length,
    shown: Math.min(duplicates.length, limit),
    groups: duplicates.slice(0, limit),
  };
}

export async function listReceivingAccounts() {
  return prisma.receivingAccount.findMany({
    where: { active: true },
    orderBy: { bankName: "asc" },
    select: {
      id: true,
      bankName: true,
      accountType: true,
      accountLast4: true,
      breBKey: true,
      holderName: true,
    },
  });
}

/** Same text as the dashboard's WhatsApp button. */
export async function getGeneralReport(): Promise<string> {
  const [balances, funds] = await Promise.all([
    loadLotBalances(),
    getFundBalances(),
  ]);
  return generateWhatsAppReport(
    balances,
    funds.consolidated.balance,
    todayInColombia()
  );
}

/** Same text as the lot page's WhatsApp button, or null for an unknown lot. */
export async function getLotReport(
  lotNumber: string,
  allYears: boolean
): Promise<string | null> {
  const data = await loadLot(lotNumber);
  if (!data) return null;
  const { lot, debt, quotas } = data;
  const today = todayInColombia();
  const report = allYears
    ? { quotaBreakdown: quotas, contributions: lot.contributions }
    : filterReportByYear(quotas, lot.contributions, today.getFullYear());
  return generateLotReport(
    lot.lotNumber,
    lot.owner,
    debt,
    report.quotaBreakdown,
    report.contributions,
    today
  );
}
