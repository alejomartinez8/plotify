import { describe, expect, it } from "vitest";
import { isNoteRedundant } from "@/lib/contribution-note";

const JAN_2025 = 2025 * 12;
const JAN_2026 = 2026 * 12;
const range = (start: number, count: number) =>
  Array.from({ length: count }, (_, i) => start + i);
const TREES = "Recoger árboles caídos por lluvias";

const covers = (
  months: number[],
  labels: string[] = [],
  portions: { hasInstallment?: boolean; hasRemainder?: boolean } = {}
) => ({
  months,
  labels,
  hasInstallment: false,
  hasRemainder: false,
  ...portions,
});

const octToDec = covers(range(JAN_2026 + 9, 3), [TREES]);
const works = covers([], ["Riel principal"]);

describe("isNoteRedundant", () => {
  it.each([
    ["Oct, Nov, Dic 2026 y recoger árboles caídos", octToDec],
    ["Mantenimiento Octubre, Noviembre, Diciembre", octToDec],
    [
      "Saldo Oct, recoger árboles caídos, Nov y abono a Dic 2026",
      { ...octToDec, hasInstallment: true, hasRemainder: true },
    ],
    [
      "Sept a Dic 2026 y recoger árboles caídos",
      covers(range(JAN_2026 + 8, 4), [TREES]),
    ],
    ["Sept 26", covers([JAN_2026 + 8])],
    ["ene-feb-mar-abr-may", covers(range(JAN_2025, 5))],
    ["Julio - Diciembre (6 meses)", covers(range(JAN_2025 + 6, 6))],
    ["Dic-Marzo 2026", covers(range(JAN_2025 + 11, 4))],
    ["Hasta noviembre", covers(range(JAN_2025 + 2, 9))],
    ["Mantenimientos 2026", covers(range(JAN_2025 + 11, 12))],
    ["Pago Cuota Riel Principal", works],
    ["Aportes a Obras", works],
    ["", works],
  ])("hides %j", (note, covered) => {
    expect(isNoteRedundant(note, covered)).toBe(true);
  });

  it.each([
    // Other months, year or number of months than the covered ones
    ["Ene-Jun (6 mantenimientos)", covers(range(JAN_2025, 5))],
    ["Octubre", octToDec],
    ["Hasta Diciembre", covers(range(JAN_2025 + 5, 6))],
    ["Julio 2020", covers([JAN_2026 + 6])],
    // A quota or a partial payment that is not among the covered ones
    ["Nov y recoger árboles caídos", covers([JAN_2026 + 10])],
    ["Abono Nov", covers([JAN_2026 + 10])],
    // Information the quotas don't have
    ["Feb, Mar, Abr, May 2026 (pago eugenios)", covers(range(JAN_2026 + 1, 4))],
    ["Segunda cuota (se cruza con gastos instalación camara)", works],
    ["Obras 2025-2", works],
    ["Riel principal $500.000", works],
    // Ambiguous: more than twelve months covered
    ["Ene-Dic", covers(range(JAN_2025, 15))],
  ])("keeps %j", (note, covered) => {
    expect(isNoteRedundant(note, covered)).toBe(false);
  });
});
