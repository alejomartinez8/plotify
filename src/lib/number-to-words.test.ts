import { describe, it, expect } from "vitest";
import { numberToSpanishWords, amountInWordsCOP } from "./number-to-words";

describe("numberToSpanishWords", () => {
  it.each([
    [0, "cero"],
    [1, "un"],
    [15, "quince"],
    [16, "dieciséis"],
    [21, "veintiún"],
    [30, "treinta"],
    [31, "treinta y un"],
    [100, "cien"],
    [101, "ciento un"],
    [555, "quinientos cincuenta y cinco"],
    [1000, "mil"],
    [1001, "mil un"],
    [21000, "veintiún mil"],
    [101000, "ciento un mil"],
    [150000, "ciento cincuenta mil"],
    [1_000_000, "un millón"],
    [1_250_000, "un millón doscientos cincuenta mil"],
    [2_000_000, "dos millones"],
    [21_500_300, "veintiún millones quinientos mil trescientos"],
    [1_000_000_000, "mil millones"],
    [
      123_456_789,
      "ciento veintitrés millones cuatrocientos cincuenta y seis mil setecientos ochenta y nueve",
    ],
  ])("converts %i", (value, expected) => {
    expect(numberToSpanishWords(value)).toBe(expected);
  });

  it("rejects negative and decimal amounts", () => {
    expect(() => numberToSpanishWords(-1)).toThrow(RangeError);
    expect(() => numberToSpanishWords(10.5)).toThrow(RangeError);
  });
});

describe("amountInWordsCOP", () => {
  it("appends pesos M/CTE", () => {
    expect(amountInWordsCOP(350000)).toBe(
      "trescientos cincuenta mil pesos M/CTE"
    );
  });

  it("adds 'de' after exact millions", () => {
    expect(amountInWordsCOP(1_000_000)).toBe("un millón de pesos M/CTE");
    expect(amountInWordsCOP(3_000_000)).toBe("tres millones de pesos M/CTE");
  });

  it("does not add 'de' when millions have a remainder", () => {
    expect(amountInWordsCOP(1_250_000)).toBe(
      "un millón doscientos cincuenta mil pesos M/CTE"
    );
  });
});
