const MONTH_NAMES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

/** 0-11 for a month name or its abbreviation ("sept", "Oct"), otherwise -1. */
export function monthIndex(word: string): number {
  return word.length < 3
    ? -1
    : MONTH_NAMES.findIndex((name) => name.startsWith(word.toLowerCase()));
}

/** What a contribution covers, to compare it with its written note. */
export interface CoveredItems {
  /** Months since year 0 */
  months: number[];
  /** Names of the quotas that are not monthly */
  labels: string[];
  hasInstallment: boolean;
  hasRemainder: boolean;
}

// Words that say nothing the type badge and the covered quotas don't
const FILLER_WORDS = new Set(
  (
    "y e a al de del la el los las por para hasta " +
    "pago pagos aporte aportes cuota cuotas mes meses " +
    "mantenimiento mantenimientos mant obra obras"
  ).split(" ")
);
const INSTALLMENT_WORDS = new Set(["abono", "abonos"]);
const REMAINDER_WORDS = new Set(["resto", "saldo", "ajuste"]);
const RANGE_SEPARATORS = new Set(["-", "–", "a"]);
const COUNTED_WORDS = new Set(["meses", "mantenimientos", "cuotas"]);

function tokenize(text: string): string[] {
  const plain = text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return plain.match(/[a-z]+|\d+|[^\sa-z\d]/g) ?? [];
}

/**
 * Whether a note only repeats the quotas already shown for its contribution.
 * Anything not understood counts as new information, so when in doubt the
 * note stays visible.
 */
export function isNoteRedundant(note: string, covered: CoveredItems): boolean {
  const tokens = tokenize(note);
  const labelWords = new Set(covered.labels.flatMap(tokenize));
  const years = new Set(covered.months.map((m) => Math.floor(m / 12)));
  const coveredMonths = new Set(covered.months.map((m) => m % 12));
  const noteMonths = new Set<number>();

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];

    const month = monthIndex(token);
    if (month >= 0) {
      noteMonths.add(month);
      const rangeStart = RANGE_SEPARATORS.has(tokens[i - 1])
        ? monthIndex(tokens[i - 2] ?? "")
        : -1;
      if (rangeStart >= 0) {
        for (let m = rangeStart; m !== month; m = (m + 1) % 12) {
          noteMonths.add(m);
        }
      } else if (tokens[i - 1] === "hasta") {
        // "Up to November" only gives the last month
        if (covered.months.at(-1)! % 12 !== month) return false;
        coveredMonths.forEach((m) => noteMonths.add(m));
      }
      continue;
    }

    if (/^\d+$/.test(token)) {
      const value = Number(token);
      const isYear = years.has(value) || years.has(2000 + value);
      const isCount =
        COUNTED_WORDS.has(tokens[i + 1]) && value === covered.months.length;
      if (isYear || isCount) continue;
      return false;
    }

    if (labelWords.has(token) || FILLER_WORDS.has(token)) continue;
    if (INSTALLMENT_WORDS.has(token) && covered.hasInstallment) continue;
    if (REMAINDER_WORDS.has(token) && covered.hasRemainder) continue;
    if (/^[^a-z\d$#%]$/.test(token)) continue;
    return false;
  }

  if (noteMonths.size === 0) return true;
  // More than a year covered: month names alone can't tell if they match
  if (coveredMonths.size !== covered.months.length) return false;
  return (
    noteMonths.size === coveredMonths.size &&
    Array.from(noteMonths).every((m) => coveredMonths.has(m))
  );
}
