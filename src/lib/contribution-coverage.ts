import { isNoteRedundant, monthIndex } from "@/lib/contribution-note";
import { translations } from "@/lib/translations";
import { countsTowardsQuotas, getLotQuotas, parseLocalDate } from "@/lib/utils";

const t = translations.quotaCoverage;

export interface CoverageInfo {
  /** Short text with the quotas the contribution covers */
  text: string;
  /** The written description only repeats that text */
  repeatsNote: boolean;
}

/** Coverage of each contribution, by contribution id. */
export type ContributionCoverage = Record<number, CoverageInfo>;

interface CoverageQuota {
  id: string;
  quotaType: string;
  amount: number;
  description: string | null;
  dueDate: string | null;
  stages: number[];
}

interface CoverageContribution {
  id: number;
  type: string;
  amount: number;
  date: string;
  description?: string | null;
}

interface CoverageLot {
  initialWorksDebt: number;
  stage: number;
  maintenanceActiveFrom?: string | null;
}

/**
 * How much of a quota a payment covers: all of it, a part that leaves a
 * balance ("installment"), or what was left from earlier payments ("remainder").
 */
type Portion = "full" | "installment" | "remainder";

interface QuotaSlot {
  label: string;
  /** Months since year 0 when the quota is a monthly one, otherwise null */
  month: number | null;
  amount: number;
}

interface CoveredQuota extends QuotaSlot {
  portion: Portion;
}

/** Reads "Ene. 2025", "Sept 2026" or "Enero 2026"; null for other texts. */
function parseMonth(description: string): number | null {
  const match = description.trim().match(/^([a-z]{3,})\.?\s+(\d{4})$/i);
  if (!match) return null;
  const month = monthIndex(match[1]);
  return month < 0 ? null : Number(match[2]) * 12 + month;
}

function toSlot(quota: CoverageQuota): QuotaSlot {
  const label = quota.description?.trim() ?? "";
  const due = parseLocalDate(quota.dueDate!);
  return {
    label,
    month: label ? parseMonth(label) : due.getFullYear() * 12 + due.getMonth(),
    amount: quota.amount,
  };
}

const yearOf = (month: number) => Math.floor(month / 12);

function describe(covered: CoveredQuota[], credit: number): string {
  // Consecutive months paid in full become one range
  const ranges: { from: number; to: number; portion: Portion }[] = [];
  for (const { month, portion } of covered) {
    if (month === null) continue;
    const last = ranges.at(-1);
    if (
      last?.portion === "full" &&
      portion === "full" &&
      month === last.to + 1
    ) {
      last.to = month;
    } else {
      ranges.push({ from: month, to: month, portion });
    }
  }

  const suffix = (portion: Portion) =>
    portion === "full" ? "" : ` (${t[portion]})`;

  const parts = ranges.map(({ from, to, portion }, index) => {
    // The year is written once for neighbours of the same year
    const next = ranges[index + 1];
    const sameYearAsNext =
      next &&
      yearOf(from) === yearOf(to) &&
      yearOf(next.from) === yearOf(to) &&
      yearOf(next.to) === yearOf(to);
    const end = `${t.months[to % 12]}${sameYearAsNext ? "" : ` ${yearOf(to)}`}`;
    if (from === to) return `${end}${suffix(portion)}`;
    const start = `${t.months[from % 12]}${
      yearOf(from) === yearOf(to) ? "" : ` ${yearOf(from)}`
    }`;
    return `${start}–${end}`;
  });

  for (const { month, label, portion } of covered) {
    if (month === null) parts.push(`${label}${suffix(portion)}`);
  }
  if (credit > 0) parts.push(t.credit);
  return parts.join(", ");
}

/**
 * Describes which quotas each contribution of a lot covers. Payments are
 * applied by date to the oldest quotas first, the same rule as
 * `buildQuotaBreakdown`, so both always agree. Contributions that do not
 * count towards quotas are left out.
 */
export function buildContributionCoverage(
  quotaConfigs: CoverageQuota[],
  contributions: CoverageContribution[],
  lot: CoverageLot
): ContributionCoverage {
  const quotas = getLotQuotas(quotaConfigs, lot);
  const slotsByType: Record<string, QuotaSlot[]> = {
    maintenance: quotas.maintenance.map(toSlot),
    works: quotas.works.map(toSlot),
  };
  if (lot.initialWorksDebt > 0) {
    slotsByType.works.unshift({
      label: t.initialDebt,
      month: null,
      amount: lot.initialWorksDebt,
    });
  }

  const coverage: ContributionCoverage = {};
  for (const [type, allSlots] of Object.entries(slotsByType)) {
    const slots = allSlots.filter((slot) => slot.amount > 0);
    if (slots.length === 0) continue;

    const payments = contributions
      .filter((c) => c.type === type && countsTowardsQuotas(c, lot))
      .sort(
        (a, b) =>
          parseLocalDate(a.date).getTime() - parseLocalDate(b.date).getTime() ||
          a.id - b.id
      );

    let index = 0;
    let alreadyPaid = 0;
    for (const payment of payments) {
      let left = payment.amount;
      const covered: CoveredQuota[] = [];
      while (left > 0 && index < slots.length) {
        const slot = slots[index];
        const pending = slot.amount - alreadyPaid;
        if (left < pending) {
          covered.push({ ...slot, portion: "installment" });
          alreadyPaid += left;
          left = 0;
        } else {
          covered.push({
            ...slot,
            portion: alreadyPaid > 0 ? "remainder" : "full",
          });
          left -= pending;
          index += 1;
          alreadyPaid = 0;
        }
      }
      const text = describe(covered, left);
      if (!text) continue;
      coverage[payment.id] = {
        text,
        repeatsNote: isNoteRedundant(payment.description ?? "", {
          months: covered.flatMap(({ month }) => month ?? []),
          labels: covered.flatMap(({ month, label }) =>
            month === null ? label : []
          ),
          hasInstallment: covered.some((c) => c.portion === "installment"),
          hasRemainder: covered.some((c) => c.portion === "remainder"),
        }),
      };
    }
  }
  return coverage;
}

/** `buildContributionCoverage` for the contributions of several lots. */
export function buildCoverageForLots(
  quotaConfigs: CoverageQuota[],
  contributions: (CoverageContribution & { lotId: string | number })[],
  lots: (CoverageLot & { id: string })[]
): ContributionCoverage {
  const byLot = new Map<string, CoverageContribution[]>();
  for (const contribution of contributions) {
    const lotId = String(contribution.lotId);
    byLot.set(lotId, [...(byLot.get(lotId) ?? []), contribution]);
  }
  return Object.assign(
    {},
    ...lots.map((lot) =>
      buildContributionCoverage(quotaConfigs, byLot.get(lot.id) ?? [], lot)
    )
  );
}
