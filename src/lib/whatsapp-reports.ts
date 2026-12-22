import { Contribution } from "@/types/contributions.types";
import { LotDebtDetail, SimpleLotBalance } from "@/types/quotas.types";
import {
  QuotaLineStatus,
  formatCurrency,
  formatDateForDisplay,
  parseLocalDate,
} from "@/lib/utils";
import { translations } from "@/lib/translations";

const t = translations.whatsapp;

/** General report: summary plus the list of lots with debt. */
export function generateWhatsAppReport(
  lotBalances: SimpleLotBalance[],
  consolidatedBalance: number,
  now: Date = new Date()
): string {
  const today = formatDateForDisplay(now);
  const lines: string[] = [];

  const overdueCount = lotBalances.filter((l) => l.status === "overdue").length;
  const currentCount = lotBalances.filter((l) => l.status === "current").length;
  const totalDebt = lotBalances.reduce(
    (sum, l) => sum + l.outstandingBalance,
    0
  );

  lines.push(`${t.reportTitle} — ${today}`);
  lines.push(t.reportSeparator);
  lines.push(t.summaryTitle);
  lines.push(
    `${t.summaryTotalLots} ${lotBalances.length} · ${t.summaryOverdue} 🔴 ${overdueCount} · ${t.summaryCurrent} ✅ ${currentCount}`
  );
  lines.push(`${t.summaryDebt} ${formatCurrency(totalDebt)}`);
  lines.push(`${t.summaryCashBalance} ${formatCurrency(consolidatedBalance)}`);
  lines.push(t.reportSeparator);
  lines.push(t.reportDebtorsList);
  lines.push(t.reportDebtorsMotivation);

  const debtors = [...lotBalances]
    .filter((l) => l.outstandingBalance > 0)
    .sort((a, b) =>
      a.lotNumber.localeCompare(b.lotNumber, undefined, { numeric: true })
    );

  for (const lot of debtors) {
    lines.push(
      `🔴 ${t.lotPrefix} ${lot.lotNumber}* — ${lot.owner} — ${formatCurrency(lot.outstandingBalance)}`
    );
  }

  lines.push(t.reportSeparator);
  lines.push(t.summaryFooter);

  return lines.join("\n");
}

function getPaymentTypeLabel(type: string): string {
  if (type === "maintenance") return t.lotReportPaymentTypeMaintenance;
  if (type === "works") return t.lotReportPaymentTypeWorks;
  return t.lotReportPaymentTypeOthers;
}

/** Account statement of a single lot. */
export function generateLotReport(
  lotNumber: string,
  owner: string,
  debtDetail: LotDebtDetail,
  quotaBreakdown: QuotaLineStatus[],
  contributions: Contribution[],
  now: Date = new Date()
): string {
  const today = formatDateForDisplay(now);
  const lines: string[] = [];

  lines.push(t.lotReportTitle);
  lines.push(`${t.lotReportLotPrefix} ${lotNumber}* — ${owner}`);
  lines.push(t.reportSeparator);

  const maintenanceLines = quotaBreakdown.filter(
    (q) => q.quotaType === "maintenance"
  );
  const worksLines = quotaBreakdown.filter(
    (q) => q.quotaType === "works" || q.quotaType === "initial"
  );

  if (maintenanceLines.length > 0) {
    lines.push(t.lotReportMaintenance);
    for (const q of maintenanceLines) {
      const icon =
        q.status === "paid"
          ? t.lotReportQuotaPaid
          : q.status === "partial"
            ? t.lotReportQuotaPartial
            : t.lotReportQuotaOwed;
      const suffix =
        q.status === "partial"
          ? ` (${formatCurrency(q.paidAmount)} / ${formatCurrency(q.amount)})`
          : ` — ${formatCurrency(q.amount)}`;
      lines.push(`  ${icon} ${q.label}${suffix}`);
    }
    lines.push("");
  }

  if (worksLines.length > 0) {
    lines.push(t.lotReportWorks);
    for (const q of worksLines) {
      const icon =
        q.status === "paid"
          ? t.lotReportQuotaPaid
          : q.status === "partial"
            ? t.lotReportQuotaPartial
            : t.lotReportQuotaOwed;
      const suffix =
        q.status === "partial"
          ? ` (${formatCurrency(q.paidAmount)} / ${formatCurrency(q.amount)})`
          : ` — ${formatCurrency(q.amount)}`;
      lines.push(`  ${icon} ${q.label}${suffix}`);
    }
    lines.push("");
  }

  lines.push(t.reportSeparator);

  // Payments made section
  lines.push(t.lotReportPayments);
  const sortedContributions = [...contributions].sort((a, b) =>
    a.date.localeCompare(b.date)
  );

  if (sortedContributions.length === 0) {
    lines.push(`  ${t.lotReportNoPayments}`);
  } else {
    for (const c of sortedContributions) {
      const date = formatDateForDisplay(c.date);
      const type = getPaymentTypeLabel(c.type);
      const amount = formatCurrency(c.amount);
      lines.push(
        `  ${t.lotReportDate} ${date} | [${type}] ${c.description} | ${amount}`
      );
    }
  }
  lines.push("");

  lines.push(t.reportSeparator);

  if (debtDetail.outstandingBalance > 0) {
    lines.push(
      `${t.lotReportTotalOwed} ${formatCurrency(debtDetail.outstandingBalance)}`
    );
  } else {
    lines.push(t.lotReportCurrentStatus);
  }

  lines.push(`${t.lotReportDate} ${today}`);
  lines.push(t.summaryFooter);

  return lines.join("\n");
}

/**
 * Limits the report to the given year. Works quotas (e.g. portón) are one-off
 * obligations, so they and their payments are always included regardless of
 * year; maintenance quotas and the remaining payments are filtered by year.
 */
export function filterReportByYear(
  quotaBreakdown: QuotaLineStatus[],
  contributions: Contribution[],
  year: number
): { quotaBreakdown: QuotaLineStatus[]; contributions: Contribution[] } {
  return {
    quotaBreakdown: quotaBreakdown.filter(
      (q) => q.quotaType !== "maintenance" || q.year === year
    ),
    contributions: contributions.filter(
      (c) => c.type === "works" || parseLocalDate(c.date).getFullYear() === year
    ),
  };
}
