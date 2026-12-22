import { describe, it, expect } from "vitest";
import { filterReportByYear, generateLotReport } from "@/lib/whatsapp-reports";
import { Contribution } from "@/types/contributions.types";
import { QuotaLineStatus } from "@/lib/utils";

function makeQuota(overrides: Partial<QuotaLineStatus>): QuotaLineStatus {
  return {
    id: "q",
    label: "Quota",
    quotaType: "maintenance",
    amount: 100,
    paidAmount: 100,
    status: "paid",
    ...overrides,
  };
}

function makeContribution(overrides: Partial<Contribution>): Contribution {
  return {
    id: 1,
    lotId: "1",
    type: "maintenance",
    amount: 100,
    date: "2026-01-01",
    description: "Payment",
    ...overrides,
  } as Contribution;
}

describe("filterReportByYear", () => {
  it("keeps works quotas and payments from previous years", () => {
    const quotas = [
      makeQuota({ id: "m-2025", quotaType: "maintenance", year: 2025 }),
      makeQuota({ id: "m-2026", quotaType: "maintenance", year: 2026 }),
      makeQuota({ id: "gate", quotaType: "works", year: 2025 }),
      makeQuota({ id: "initial", quotaType: "initial" }),
    ];
    const contributions = [
      makeContribution({ id: 1, type: "maintenance", date: "2025-06-01" }),
      makeContribution({ id: 2, type: "maintenance", date: "2026-09-18" }),
      makeContribution({ id: 3, type: "works", date: "2025-01-31" }),
      makeContribution({ id: 4, type: "others", date: "2025-03-01" }),
    ];

    const result = filterReportByYear(quotas, contributions, 2026);

    expect(result.quotaBreakdown.map((q) => q.id)).toEqual([
      "m-2026",
      "gate",
      "initial",
    ]);
    expect(result.contributions.map((c) => c.id)).toEqual([2, 3]);
  });
});

describe("generateLotReport", () => {
  const now = new Date(2026, 11, 22);
  const debt = {
    lotId: "1",
    initialWorksDebt: 0,
    maintenanceDebt: 150,
    worksDebt: 0,
    totalDebt: 150,
    maintenanceContributions: 150,
    worksContributions: 0,
    totalContributions: 150,
    totalQuotas: 300,
    outstandingBalance: 150,
    status: "overdue" as const,
  };

  it("lists quotas, payments by date and the total owed", () => {
    const report = generateLotReport(
      "12",
      "Ana",
      debt,
      [
        makeQuota({ label: "Ene 2026" }),
        makeQuota({ label: "Feb 2026", paidAmount: 50, status: "partial" }),
        makeQuota({ label: "Gate", quotaType: "works", status: "owed" }),
      ],
      [
        makeContribution({ date: "2026-02-01", description: "Second" }),
        makeContribution({ date: "2026-01-01", description: "First" }),
      ],
      now
    ).replace(/\u00a0/g, " ");

    expect(report).toContain("🏡 *Lote 12* — Ana");
    expect(report).toContain("✅ Ene 2026 — $ 100");
    expect(report).toContain("⚠️ Feb 2026 ($ 50 / $ 100)");
    expect(report).toContain("🔴 Gate — $ 100");
    expect(report.indexOf("First")).toBeLessThan(report.indexOf("Second"));
    expect(report).toContain("💰 *Total adeudado:* $ 150");
    expect(report).toContain("📅 22/12/2026");
  });

  it("says the lot is up to date when nothing is owed", () => {
    const report = generateLotReport(
      "12",
      "Ana",
      { ...debt, outstandingBalance: 0 },
      [],
      [],
      now
    );
    expect(report).toContain("✅ *Al día*");
    expect(report).toContain("Sin pagos registrados");
  });
});
