import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildContributionCoverage,
  buildCoverageForLots,
} from "@/lib/contribution-coverage";
import type { ContributionCoverage } from "@/lib/contribution-coverage";
import { buildQuotaBreakdown } from "@/lib/utils";

const pad = (n: number) => String(n).padStart(2, "0");
const quota = (
  id: string,
  dueDate: string,
  description: string | null,
  amount = 60000,
  quotaType = "maintenance"
) => ({ id, quotaType, amount, description, dueDate, stages: [1] });

const NAMES_2025 =
  "Ene. Feb. Mar. Abr. May. Jun. Jul. Ago. Sept. Oct. Nov. Dic.".split(" ");
const NAMES_2026 =
  "Enero Febrero Marzo Abril Mayo Junio Julio Agosto Sept Oct Nov Dic".split(
    " "
  );
const monthly = [
  ...NAMES_2025.map((m, i) =>
    quota(`25-${i}`, `2025-${pad(i + 1)}-05`, `${m} 2025`)
  ),
  ...NAMES_2026.map((m, i) =>
    quota(`26-${i}`, `2026-${pad(i + 1)}-05`, `${m} 2026`)
  ),
];
const quotas = [
  ...monthly,
  quota("trees", "2026-10-20", "Recoger árboles", 20000),
  quota("gate", "2025-01-31", "Portón", 300000, "works"),
  quota("rail", "2025-07-31", "Riel principal", 500000, "works"),
];
const lot = { id: "a", initialWorksDebt: 0, stage: 1 };
const pay = (
  id: number,
  date: string,
  amount: number,
  type = "maintenance"
) => ({ id, date, amount, type, lotId: "a" });

const texts = (coverage: ContributionCoverage) =>
  Object.fromEntries(
    Object.entries(coverage).map(([id, { text }]) => [id, text])
  );

describe("buildContributionCoverage", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 28));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("covers the oldest quotas first, whatever the input order", () => {
    const payments = [
      pay(4, "2026-12-13", 80000),
      pay(3, "2026-03-14", 720000),
      pay(2, "2025-07-09", 360000),
      pay(1, "2025-01-23", 300000),
    ];
    expect(texts(buildContributionCoverage(quotas, payments, lot))).toEqual({
      1: "Ene–May 2025",
      2: "Jun–Nov 2025",
      3: "Dic 2025–Oct 2026, Nov 2026 (abono), Recoger árboles",
      4: "Nov (resto), Dic 2026",
    });
    // Same rule as the quota status table: everything is paid
    expect(
      buildQuotaBreakdown(quotas, payments, lot)
        .filter((line) => line.quotaType === "maintenance")
        .every((line) => line.status === "paid")
    ).toBe(true);
  });

  it("marks partial payments and the ones that complete them", () => {
    expect(
      texts(
        buildContributionCoverage(
          quotas,
          [
            pay(1, "2025-01-23", 50000),
            pay(2, "2025-02-28", 60000),
            pay(3, "2025-03-08", 5000),
          ],
          lot
        )
      )
    ).toEqual({
      1: "Ene 2025 (abono)",
      2: "Ene (resto), Feb 2025 (abono)",
      3: "Feb 2025 (abono)",
    });
  });

  it("applies works to the initial debt before the works quotas", () => {
    expect(
      texts(
        buildContributionCoverage(
          quotas,
          [
            pay(1, "2025-01-31", 500000, "works"),
            pay(2, "2025-02-17", 800000, "works"),
            pay(3, "2025-03-17", 900000, "works"),
          ],
          { ...lot, initialWorksDebt: 1000000 }
        )
      )
    ).toEqual({
      1: "Saldo inicial (abono)",
      2: "Saldo inicial (resto), Portón",
      3: "Riel principal, Saldo a favor",
    });
  });

  it("uses the due date when a quota has no description", () => {
    expect(
      texts(
        buildContributionCoverage(
          [quota("x", "2026-04-05", null)],
          [pay(1, "2026-04-01", 60000)],
          lot
        )
      )
    ).toEqual({ 1: "Abr 2026" });
  });

  it("leaves out contributions that do not offset quotas", () => {
    expect(
      texts(
        buildContributionCoverage(
          quotas,
          [
            pay(1, "2025-05-01", 60000),
            pay(2, "2026-02-01", 60000, "others"),
            pay(3, "2026-02-01", 60000),
          ],
          { ...lot, maintenanceActiveFrom: "2026-01-01" }
        )
      )
    ).toEqual({ 3: "Ene 2026" });
  });

  it("tells whether the note repeats the covered quotas", () => {
    const coverage = buildContributionCoverage(
      quotas,
      [
        { ...pay(1, "2025-01-23", 120000), description: "Ene, Feb" },
        { ...pay(2, "2025-03-08", 60000), description: "Marzo (en efectivo)" },
      ],
      lot
    );
    expect(coverage[1].repeatsNote).toBe(true);
    expect(coverage[2].repeatsNote).toBe(false);
  });

  it("keeps the payments of each lot apart", () => {
    expect(
      texts(
        buildCoverageForLots(
          quotas,
          [
            pay(1, "2025-01-10", 60000),
            { ...pay(2, "2025-02-10", 60000), lotId: "b" },
          ],
          [lot, { ...lot, id: "b" }]
        )
      )
    ).toEqual({ 1: "Ene 2025", 2: "Ene 2025" });
  });
});
