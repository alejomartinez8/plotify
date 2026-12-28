import { PDFDocument, PDFFont, PDFPage, StandardFonts, rgb } from "pdf-lib";
import { translations } from "@/lib/translations";
import { amountInWordsCOP } from "@/lib/number-to-words";
import { docTypeLabel, formatDocId } from "@/lib/third-party-receipt";
import { RECEIPT_WORK_DEFAULTS } from "@/lib/constants";
import { formatDateForStorage } from "@/lib/utils";
import type { Contribution } from "@/types/contributions.types";

const t = translations.thirdPartyReceipt;
const p = t.pdf;

export interface ReceiptPdfData {
  receiptNumber: string;
  receptionDate: string; // YYYY-MM-DD
  lotNumber: string;
  amount: number;
  payerDocType: string | null;
  payerDocNumber: string | null;
  payerName: string | null;
  payerAddress: string | null;
  payerMunicipality: string | null;
  payerPhone: string | null;
  payerEmail: string | null;
  paymentMethod: string | null;
  paymentReference: string | null;
  transferChannel: string | null;
  receivingBank: string | null;
  accountLast4: string | null;
  receivingBreBKey: string | null;
  receivingHolderName: string | null;
  receivingHolderDocType: string | null;
  receivingHolderDocNumber: string | null;
  workLocation: string | null;
  workDescription: string | null;
}

/** Receipt content of a contribution that already has its number. */
export function toReceiptPdfData(
  contribution: Contribution & { lot: { lotNumber: string } }
): ReceiptPdfData {
  return {
    receiptNumber: contribution.thirdPartyReceiptNumber ?? "",
    receptionDate: formatDateForStorage(contribution.date),
    lotNumber: contribution.lot.lotNumber,
    amount: contribution.amount,
    payerDocType: contribution.payerDocType ?? null,
    payerDocNumber: contribution.payerDocNumber ?? null,
    payerName: contribution.payerName ?? null,
    payerAddress: contribution.payerAddress ?? null,
    payerMunicipality: contribution.payerMunicipality ?? null,
    payerPhone: contribution.payerPhone ?? null,
    payerEmail: contribution.payerEmail ?? null,
    paymentMethod: contribution.paymentMethod ?? null,
    paymentReference: contribution.paymentReference ?? null,
    transferChannel: contribution.transferChannel ?? null,
    receivingBank: contribution.receivingBank ?? null,
    accountLast4: contribution.accountLast4 ?? null,
    receivingBreBKey: contribution.receivingBreBKey ?? null,
    receivingHolderName: contribution.receivingHolderName ?? null,
    receivingHolderDocType: contribution.receivingHolderDocType ?? null,
    receivingHolderDocNumber: contribution.receivingHolderDocNumber ?? null,
    workLocation:
      contribution.workLocation || RECEIPT_WORK_DEFAULTS.workLocation,
    workDescription:
      contribution.workDescription || RECEIPT_WORK_DEFAULTS.workDescription,
  };
}

// Half letter, landscape (8.5" x 5.5")
const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 396;
const MARGIN = 28;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const COLUMN_GAP = 20;
const COLUMN_WIDTH = (CONTENT_WIDTH - COLUMN_GAP) / 2;
const RIGHT_X = MARGIN + COLUMN_WIDTH + COLUMN_GAP;

const FIELD_SIZE = 8;
const ROW_HEIGHT = 14;
const WRAP_LINE_HEIGHT = 11;

const NAVY = rgb(0.13, 0.23, 0.32);
const TEAL = rgb(0.05, 0.47, 0.42);
const TEXT = rgb(0.15, 0.15, 0.15);
const MUTED = rgb(0.4, 0.4, 0.4);
const LINE = rgb(0.55, 0.55, 0.55);

/**
 * Standard PDF fonts only encode WinAnsi (Latin-1). Spanish accents and ñ
 * are fine; anything else (emoji, other scripts) is dropped so the
 * receipt never fails to render.
 */
export function toWinAnsi(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "");
}

function formatPesos(amount: number): string {
  return new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 }).format(
    amount
  );
}

function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.slice(0, 10).split("-");
  return `${day} / ${month} / ${year}`;
}

function wrapText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number
): string[] {
  const words = toWinAnsi(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : [""];
}

type Color = ReturnType<typeof rgb>;

/**
 * Writes one vertical column of the receipt. Each column keeps its own
 * cursor so the two halves of the landscape page fill independently.
 */
class Column {
  constructor(
    private page: PDFPage,
    private regular: PDFFont,
    private bold: PDFFont,
    private x: number,
    private width: number,
    public y: number
  ) {}

  text(
    value: string,
    options: { x?: number; size?: number; font?: PDFFont; color?: Color } = {}
  ) {
    this.page.drawText(toWinAnsi(value), {
      x: options.x ?? this.x,
      y: this.y,
      size: options.size ?? FIELD_SIZE,
      font: options.font ?? this.regular,
      color: options.color ?? TEXT,
    });
  }

  heading(value: string) {
    this.text(value, { font: this.bold, size: 8.5, color: TEAL });
    this.y -= ROW_HEIGHT;
  }

  /** "Label value" with the value underlined, like a filled form line. */
  field(
    label: string,
    value: string | null | undefined,
    options: { x?: number; width?: number; maxLines?: number } = {}
  ) {
    const x = options.x ?? this.x;
    const width = options.width ?? this.width;
    const labelWidth = this.regular.widthOfTextAtSize(
      toWinAnsi(label),
      FIELD_SIZE
    );
    const valueX = x + labelWidth + 4;
    const wrapped = wrapText(
      value || "",
      this.bold,
      FIELD_SIZE,
      width - labelWidth - 4
    );
    // Keep the receipt on one page: long values are cut with "..."
    const maxLines = options.maxLines ?? 2;
    const lines = wrapped.slice(0, maxLines);
    if (wrapped.length > maxLines) {
      lines[maxLines - 1] = `${lines[maxLines - 1].replace(/\s*\S*$/, "")}...`;
    }

    this.text(label, { x });
    lines.forEach((line, index) => {
      if (index > 0) this.y -= WRAP_LINE_HEIGHT;
      this.text(line, { x: valueX, font: this.bold });
      this.page.drawLine({
        start: { x: valueX, y: this.y - 2.5 },
        end: { x: x + width, y: this.y - 2.5 },
        thickness: 0.4,
        color: LINE,
      });
    });
    this.y -= ROW_HEIGHT;
  }

  /** Two fields side by side within the column. */
  fieldPair(
    left: [string, string | null | undefined],
    right: [string, string | null | undefined],
    leftShare = 0.5
  ) {
    const gap = 8;
    const leftWidth = (this.width - gap) * leftShare;
    const startY = this.y;
    this.field(left[0], left[1], { width: leftWidth });
    const leftEnd = this.y;
    this.y = startY;
    this.field(right[0], right[1], {
      x: this.x + leftWidth + gap,
      width: this.width - leftWidth - gap,
    });
    this.y = Math.min(this.y, leftEnd);
  }

  paragraph(value: string, size = 7.2) {
    for (const line of wrapText(value, this.regular, size, this.width)) {
      this.text(line, { size });
      this.y -= size + 2.4;
    }
  }

  space(points: number) {
    this.y -= points;
  }
}

interface Receiver {
  name: string;
  id: string;
}

function drawSignatures(
  page: PDFPage,
  regular: PDFFont,
  bold: PDFFont,
  y: number,
  receiver: Receiver
) {
  // Same sides as the data columns: payer left, receiver right
  const signatures: [number, string, string][] = [
    [MARGIN, p.payerSignatureTitle, p.payerSignatureCaption],
    [
      RIGHT_X,
      receiver.name,
      [p.receiverSignatureCaption, receiver.id].filter(Boolean).join(" · "),
    ],
  ];
  for (const [x, title, caption] of signatures) {
    page.drawLine({
      start: { x, y },
      end: { x: x + COLUMN_WIDTH, y },
      thickness: 0.7,
      color: TEXT,
    });
    page.drawText(toWinAnsi(title), {
      x,
      y: y - 10,
      size: 7.5,
      font: bold,
      color: TEAL,
    });
    page.drawText(toWinAnsi(caption), {
      x,
      y: y - 19,
      size: 6.5,
      font: regular,
      color: MUTED,
    });
  }
}

function checkbox(selected: boolean): string {
  return selected ? "(X)" : "( )";
}

/** Builds the "Recibo de dineros de terceros" PDF for one contribution. */
export async function buildThirdPartyReceiptPdf(
  data: ReceiptPdfData
): Promise<Uint8Array> {
  // The holder of the receiving account receives the funds and signs
  const receiver: Receiver = {
    name: (data.receivingHolderName ?? "").toUpperCase(),
    id: formatDocId(data.receivingHolderDocType, data.receivingHolderDocNumber),
  };
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${t.shareText} ${data.receiptNumber}`);
  if (receiver.name) pdf.setAuthor(receiver.name);
  const page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  // Header: title on the left, municipality and date on the right
  const top = PAGE_HEIGHT - MARGIN - 6;
  const header = new Column(page, regular, bold, MARGIN, COLUMN_WIDTH, top);
  header.text(`${p.title} ${data.receiptNumber}`, {
    font: bold,
    size: 12.5,
    color: NAVY,
  });
  header.space(14);
  header.text(p.subtitle, { font: bold, size: 9, color: TEAL });

  // Municipality and date share the subtitle's line, on the right
  const headerRight = new Column(
    page,
    regular,
    bold,
    RIGHT_X,
    COLUMN_WIDTH,
    top - 14
  );
  headerRight.fieldPair(
    [p.municipality, data.payerMunicipality],
    [p.receptionDate, formatDate(data.receptionDate)],
    0.45
  );

  page.drawLine({
    start: { x: MARGIN, y: top - 22 },
    end: { x: PAGE_WIDTH - MARGIN, y: top - 22 },
    thickness: 0.8,
    color: TEAL,
  });

  const columnsTop = top - 38;

  // Left column: 01 who paid
  const left = new Column(
    page,
    regular,
    bold,
    MARGIN,
    COLUMN_WIDTH,
    columnsTop
  );
  left.heading(p.section1);
  left.field(p.payerName, data.payerName);
  left.fieldPair(
    [p.docType, docTypeLabel(data.payerDocType)],
    [p.docNumber, data.payerDocNumber],
    0.42
  );
  left.field(p.address, data.payerAddress);
  left.fieldPair([p.lot, data.lotNumber], [p.phone, data.payerPhone], 0.55);
  left.field(p.email, data.payerEmail);

  // Right column: 02 holder of the receiving account and how it was paid
  const right = new Column(
    page,
    regular,
    bold,
    RIGHT_X,
    COLUMN_WIDTH,
    columnsTop
  );
  right.heading(p.section2);
  right.field(p.holderName, receiver.name);
  right.fieldPair(
    [p.docType, docTypeLabel(data.receivingHolderDocType)],
    [p.docNumber, data.receivingHolderDocNumber],
    0.42
  );
  const isCash = data.paymentMethod === "cash";
  const isBreB = data.transferChannel === "bre_b";
  const transferLabel = isBreB
    ? `${t.paymentMethods.transfer} ${p.breBChannel}`
    : t.paymentMethods.transfer;
  const method = `${checkbox(data.paymentMethod === "transfer")} ${
    transferLabel
  }   ${checkbox(isCash)} ${t.paymentMethods.cash}`;
  right.field(p.method, method);
  // Cash is handed to the holder: no account involved
  if (!isCash) {
    if (isBreB) {
      right.fieldPair(
        [p.bank, data.receivingBank],
        [p.breBKey, data.receivingBreBKey],
        0.5
      );
    } else {
      right.fieldPair(
        [p.bank, data.receivingBank],
        [p.last4, data.accountLast4],
        0.5
      );
      // Receipts issued before the transfer channel existed
      if (data.receivingBreBKey) right.field(p.breBKey, data.receivingBreBKey);
    }
  }
  right.field(p.reference, data.paymentReference);

  // Full width: 03 amount and authorized destination
  const middle = new Column(
    page,
    regular,
    bold,
    MARGIN,
    CONTENT_WIDTH,
    Math.min(left.y, right.y) - 4
  );
  middle.heading(p.section3);
  middle.fieldPair(
    [p.amount, formatPesos(data.amount)],
    [p.amountInWords, amountInWordsCOP(data.amount).toUpperCase()],
    0.32
  );
  middle.field(p.workLocation, data.workLocation);
  middle.field(p.workDescription, data.workDescription, { maxLines: 2 });

  // Full width: 04 statement (fixed text from the template) and signatures
  const bottom = new Column(
    page,
    regular,
    bold,
    MARGIN,
    CONTENT_WIDTH,
    middle.y - 4
  );
  bottom.heading(p.section4);
  bottom.paragraph(
    p.constancyParagraph1
      .replace("{name}", receiver.name)
      .replace("{id}", receiver.id)
  );
  bottom.space(2);
  bottom.paragraph(p.constancyParagraph2);

  // Leave room above the lines for both handwritten signatures
  drawSignatures(
    page,
    regular,
    bold,
    Math.max(bottom.y - 40, MARGIN + 20),
    receiver
  );

  return pdf.save();
}
