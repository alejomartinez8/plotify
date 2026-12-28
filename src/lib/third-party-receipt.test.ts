import { describe, it, expect } from "vitest";
import {
  formatReceiptNumber,
  normalizeDocNumber,
  isValidDocNumber,
  shouldMarkAsSent,
  isLotPayerPending,
  ThirdPartyReceiptSchema,
  LotPayerSchema,
  buildReceiptsCsv,
  formatDocId,
} from "./third-party-receipt";
import { RECEIPT_WORK_DEFAULTS } from "./constants";
import { translations } from "./translations";

const validInput = {
  payerDocType: "NIT",
  payerDocNumber: "900.123.456-7",
  payerName: "Constructora Ejemplo S.A.S.",
  payerAddress: "Calle 1 # 2-3",
  payerMunicipality: "Guarne",
  payerPhone: "+57 300 123 4567",
  payerEmail: "",
  paymentMethod: "transfer",
  paymentReference: "",
  transferChannel: "bank_transfer",
  receivingAccountId: "acc-1",
  workLocation: "Vía interna",
  workDescription: "Cunetas",
};

describe("formatDocId", () => {
  it("formats cédulas with thousands separators", () => {
    expect(formatDocId("CC", "8060571")).toBe("C.C. 8.060.571");
    expect(formatDocId("NIT", "900123456-7")).toBe("NIT 900123456-7");
    expect(formatDocId("CC", null)).toBe("");
  });
});

describe("isLotPayerPending", () => {
  const payer = {
    payerDocType: "CC",
    payerDocNumber: "8060571",
    payerName: "Ana",
    payerAddress: "Calle 1",
    payerMunicipality: "Guarne",
    payerPhone: null,
    payerEmail: null,
  };

  it("is false once the receipt data is complete, without phone or email", () => {
    expect(isLotPayerPending(payer)).toBe(false);
  });

  it("is true when the lot has no payer or an incomplete one", () => {
    expect(isLotPayerPending({})).toBe(true);
    expect(isLotPayerPending({ ...payer, payerAddress: null })).toBe(true);
    expect(isLotPayerPending({ ...payer, payerName: " " })).toBe(true);
  });
});

describe("formatReceiptNumber", () => {
  it("pads the yearly consecutive", () => {
    expect(formatReceiptNumber(2026, 1)).toBe("RT-2026-001");
    expect(formatReceiptNumber(2026, 42)).toBe("RT-2026-042");
    expect(formatReceiptNumber(2027, 1234)).toBe("RT-2027-1234");
  });
});

describe("document numbers", () => {
  it("strips dots and spaces", () => {
    expect(normalizeDocNumber(" 8.060.571 ")).toBe("8060571");
  });

  it("validates per document type", () => {
    expect(isValidDocNumber("CC", "8.060.571")).toBe(true);
    expect(isValidDocNumber("CC", "AB123")).toBe(false);
    expect(isValidDocNumber("NIT", "900123456-7")).toBe(true);
    expect(isValidDocNumber("NIT", "900123456-77")).toBe(false);
    expect(isValidDocNumber("CE", "E12345")).toBe(true);
    expect(isValidDocNumber("PASSPORT", "ab12345")).toBe(true);
    expect(isValidDocNumber("PASSPORT", "A1")).toBe(false);
  });
});

describe("ThirdPartyReceiptSchema", () => {
  it("keeps the receiver account for cash and clears the channel", () => {
    const result = ThirdPartyReceiptSchema.safeParse({
      ...validInput,
      paymentMethod: "cash",
      transferChannel: "bre_b",
    });
    expect(result.success).toBe(true);
    expect(result.data?.receivingAccountId).toBe("acc-1");
    expect(result.data?.transferChannel).toBeNull();
  });

  it("leaves an empty transfer channel for the account to decide", () => {
    const result = ThirdPartyReceiptSchema.safeParse({
      ...validInput,
      transferChannel: "",
    });
    expect(result.success).toBe(true);
    expect(result.data?.transferChannel).toBeNull();
  });

  it("requires who received the cash", () => {
    const result = ThirdPartyReceiptSchema.safeParse({
      ...validInput,
      paymentMethod: "cash",
      receivingAccountId: "",
    });
    expect(result.success).toBe(false);
  });

  it("requires a receiving account for transfers", () => {
    const result = ThirdPartyReceiptSchema.safeParse({
      ...validInput,
      paymentMethod: "transfer",
      receivingAccountId: "",
    });
    expect(result.success).toBe(false);
    expect(result.error?.flatten().fieldErrors.receivingAccountId).toEqual([
      translations.thirdPartyReceipt.errors.receivingAccountRequired,
    ]);
  });

  it("falls back to the fixed work location and description", () => {
    const result = ThirdPartyReceiptSchema.safeParse({
      ...validInput,
      workLocation: " ",
      workDescription: "",
    });
    expect(result.success).toBe(true);
    expect(result.data?.workLocation).toBe(RECEIPT_WORK_DEFAULTS.workLocation);
    expect(result.data?.workDescription).toBe(
      RECEIPT_WORK_DEFAULTS.workDescription
    );
  });

  it("normalizes and accepts valid data", () => {
    const result = ThirdPartyReceiptSchema.safeParse(validInput);
    expect(result.success).toBe(true);
    expect(result.data).toMatchObject({
      payerDocNumber: "900123456-7",
      payerPhone: "573001234567",
      payerEmail: null,
      paymentReference: null,
    });
  });

  it("rejects a document number that does not match its type", () => {
    const result = ThirdPartyReceiptSchema.safeParse({
      ...validInput,
      payerDocType: "CC",
      payerDocNumber: "ABC",
    });
    expect(result.success).toBe(false);
    expect(result.error?.flatten().fieldErrors.payerDocNumber).toHaveLength(1);
  });

  it("requires a known payment method", () => {
    const result = ThirdPartyReceiptSchema.safeParse({
      ...validInput,
      paymentMethod: "check",
    });
    const errors = result.error?.flatten().fieldErrors;
    expect(errors?.paymentMethod).toBeDefined();
  });

  it("validates optional email and phone only when present", () => {
    const result = ThirdPartyReceiptSchema.safeParse({
      ...validInput,
      payerEmail: "not-an-email",
      payerPhone: "12",
    });
    const errors = result.error?.flatten().fieldErrors;
    expect(errors?.payerEmail).toBeDefined();
    expect(errors?.payerPhone).toBeDefined();
  });
});

describe("LotPayerSchema", () => {
  it("accepts a lot without payer", () => {
    const result = LotPayerSchema.safeParse({});
    expect(result.success).toBe(true);
    expect(result.data?.payerDocType).toBeNull();
  });

  it("requires the document type when a number is given", () => {
    const result = LotPayerSchema.safeParse({ payerDocNumber: "123456" });
    expect(result.error?.flatten().fieldErrors.payerDocType).toBeDefined();
  });

  it.each([
    ["300.123.4567", "3001234567"],
    ["+57 (300) 123-4567", "573001234567"],
    // Pasted with invisible direction marks and a non-breaking hyphen
    ["\u202a+57 300 123\u20114567\u202c", "573001234567"],
  ])("accepts the phone %s", (typed, stored) => {
    const result = LotPayerSchema.safeParse({ payerPhone: typed });
    expect(result.data?.payerPhone).toBe(stored);
  });

  it("still rejects letters in the phone", () => {
    const result = LotPayerSchema.safeParse({ payerPhone: "300123456a" });
    expect(result.error?.flatten().fieldErrors.payerPhone).toBeDefined();
  });
});

describe("shouldMarkAsSent", () => {
  it("only moves registered receipts", () => {
    expect(shouldMarkAsSent("registered")).toBe(true);
    expect(shouldMarkAsSent("receipt_sent")).toBe(false);
    expect(shouldMarkAsSent("signed")).toBe(false);
    expect(shouldMarkAsSent(null)).toBe(false);
  });
});

describe("buildReceiptsCsv", () => {
  it("writes a BOM, headers and escaped rows", () => {
    const csv = buildReceiptsCsv([
      {
        date: "2026-03-01",
        payerDocType: "CC",
        payerDocNumber: "8060571",
        payerName: 'Ana "La Jefa" Ruiz',
        payerAddress: "Calle 1",
        payerMunicipality: "Guarne",
        amount: 350000,
        lotNumber: "E2-1",
        receiptNumber: "RT-2026-001",
        status: "signed",
      },
    ]);
    const [header, row] = csv.replace("﻿", "").split("\n");
    expect(csv.startsWith("﻿")).toBe(true);
    expect(header).toContain('"Tipo de documento"');
    expect(row).toBe(
      '"2026-03-01","C.C.","8060571","Ana ""La Jefa"" Ruiz","Calle 1","Guarne","350000","E2-1","RT-2026-001","Firmado"'
    );
  });
});
