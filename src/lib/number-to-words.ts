/**
 * Spanish number-to-words conversion for Colombian peso amounts, as written
 * on receipts ("valor en letras"). Uses the apocopated forms that precede a
 * noun ("un", "veintiún", "treinta y un"), since the words are always
 * followed by "mil", "millones" or "pesos".
 */

const UNITS_AND_TEENS = [
  "",
  "un",
  "dos",
  "tres",
  "cuatro",
  "cinco",
  "seis",
  "siete",
  "ocho",
  "nueve",
  "diez",
  "once",
  "doce",
  "trece",
  "catorce",
  "quince",
  "dieciséis",
  "diecisiete",
  "dieciocho",
  "diecinueve",
  "veinte",
  "veintiún",
  "veintidós",
  "veintitrés",
  "veinticuatro",
  "veinticinco",
  "veintiséis",
  "veintisiete",
  "veintiocho",
  "veintinueve",
];

const TENS = [
  "",
  "",
  "",
  "treinta",
  "cuarenta",
  "cincuenta",
  "sesenta",
  "setenta",
  "ochenta",
  "noventa",
];

const HUNDREDS = [
  "",
  "ciento",
  "doscientos",
  "trescientos",
  "cuatrocientos",
  "quinientos",
  "seiscientos",
  "setecientos",
  "ochocientos",
  "novecientos",
];

const MAX_SUPPORTED = 999_999_999_999;

function below100(n: number): string {
  if (n < 30) return UNITS_AND_TEENS[n];
  const tens = Math.floor(n / 10);
  const units = n % 10;
  return units === 0 ? TENS[tens] : `${TENS[tens]} y ${UNITS_AND_TEENS[units]}`;
}

function below1000(n: number): string {
  if (n === 100) return "cien";
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  return [HUNDREDS[hundreds], below100(rest)].filter(Boolean).join(" ");
}

function belowMillion(n: number): string {
  const thousands = Math.floor(n / 1000);
  const rest = n % 1000;
  const thousandsWords =
    thousands === 0
      ? ""
      : thousands === 1
        ? "mil"
        : `${below1000(thousands)} mil`;
  return [thousandsWords, below1000(rest)].filter(Boolean).join(" ");
}

function assertSupported(value: number): void {
  if (!Number.isInteger(value) || value < 0 || value > MAX_SUPPORTED) {
    throw new RangeError(
      `Amount must be an integer between 0 and ${MAX_SUPPORTED}: ${value}`
    );
  }
}

/**
 * Converts a non-negative integer to Spanish words (lowercase).
 *
 * @example numberToSpanishWords(1250000) // "un millón doscientos cincuenta mil"
 */
export function numberToSpanishWords(value: number): string {
  assertSupported(value);
  if (value === 0) return "cero";

  const millions = Math.floor(value / 1_000_000);
  const rest = value % 1_000_000;
  const millionsWords =
    millions === 0
      ? ""
      : millions === 1
        ? "un millón"
        : `${belowMillion(millions)} millones`;

  return [millionsWords, belowMillion(rest)].filter(Boolean).join(" ");
}

/**
 * Writes a peso amount in words as required on the receipt, including the
 * "de" that Spanish needs after exact millions ("un millón de pesos").
 *
 * @example amountInWordsCOP(1000000) // "un millón de pesos M/CTE"
 */
export function amountInWordsCOP(value: number): string {
  const words = numberToSpanishWords(value);
  const isExactMillions = value >= 1_000_000 && value % 1_000_000 === 0;
  return `${words}${isExactMillions ? " de" : ""} pesos M/CTE`;
}
