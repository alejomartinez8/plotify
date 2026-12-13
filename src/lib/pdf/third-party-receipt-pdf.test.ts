import { describe, it, expect } from "vitest";
import { PDFDocument } from "pdf-lib";
import {
  buildThirdPartyReceiptPdf,
  toWinAnsi,
  ReceiptPdfData,
} from "./third-party-receipt-pdf";

const data: ReceiptPdfData = {
  receiptNumber: "RT-2026-001",
  receptionDate: "2026-12-10",
  lotNumber: "E2-1",
  amount: 1250000,
  payerDocType: "CC",
  payerDocNumber: "1037654321",
  payerName: "María José Peña 👷",
  payerAddress: "Vereda El Jalisco",
  payerMunicipality: "Guarne",
  payerPhone: null,
  payerEmail: null,
  paymentMethod: "transfer",
  paymentReference: null,
  receivingBank: "Bancolombia",
  accountLast4: "4321",
  receivingBreBKey: null,
  workLocation: null,
  workDescription: null,
};

describe("buildThirdPartyReceiptPdf", () => {
  it("builds a one-page PDF titled with the receipt number", async () => {
    const bytes = await buildThirdPartyReceiptPdf(data);
    const header = new TextDecoder().decode(bytes.slice(0, 5));
    expect(header).toBe("%PDF-");

    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
    expect(doc.getTitle()).toContain("RT-2026-001");
  });
});

describe("toWinAnsi", () => {
  it("keeps Spanish characters and drops unsupported ones", () => {
    expect(toWinAnsi("Peña Gómez N.º · ñandú 👷")).toBe(
      "Peña Gómez N.º · ñandú "
    );
    expect(toWinAnsi("“citado” – guion")).toBe('"citado" - guion');
  });
});

describe("long values", () => {
  it("still fits on a single half-letter landscape page", async () => {
    const bytes = await buildThirdPartyReceiptPdf({
      ...data,
      payerName: "Nombre ".repeat(40),
      payerAddress: "Dirección ".repeat(30),
      workDescription: "Trabajo ".repeat(40),
      receivingBreBKey: "@parcelajalisco",
    });
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBe(1);
    expect(doc.getPage(0).getSize()).toEqual({ width: 612, height: 396 });
  });
});
