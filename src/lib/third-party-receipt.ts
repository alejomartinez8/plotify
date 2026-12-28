import { z } from "zod";
import { translations } from "@/lib/translations";
import { RECEIPT_WORK_DEFAULTS } from "@/lib/constants";
import {
  DOC_TYPES,
  PAYMENT_METHODS,
  RECEIPT_STATUSES,
  TRANSFER_CHANNELS,
  DocType,
  ReceiptStatus,
  TransferChannel,
  PayerFields,
} from "@/types/third-party-receipt.types";

const t = translations.thirdPartyReceipt;

/** Receipt numbers look like RT-2026-001 (yearly consecutive). */
export function formatReceiptNumber(year: number, sequence: number): string {
  return `RT-${year}-${String(sequence).padStart(3, "0")}`;
}

/** Removes the dots and spaces people type in IDs ("8.060.571" → "8060571"). */
export function normalizeDocNumber(value: string): string {
  return value.replace(/[\s.]/g, "").toUpperCase();
}

/**
 * Removes the separators people type in phones ("+57 300.123-4567") and the
 * invisible characters and special dashes that come along when pasting.
 */
export function normalizePhone(value: string): string {
  return value.replace(
    /[\s().+\-\u00ad\u2010-\u2015\u2212\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g,
    ""
  );
}

const DOC_NUMBER_PATTERNS: Record<DocType, RegExp> = {
  // Cédula de ciudadanía: digits only
  CC: /^\d{3,10}$/,
  // NIT with optional verification digit: 900123456-7
  NIT: /^\d{6,10}(-\d)?$/,
  // Cédula de extranjería and passport: alphanumeric
  CE: /^[A-Z0-9]{3,15}$/,
  PASSPORT: /^[A-Z0-9]{5,20}$/,
};

export function isValidDocNumber(docType: DocType, docNumber: string): boolean {
  return DOC_NUMBER_PATTERNS[docType].test(normalizeDocNumber(docNumber));
}

export function isReceiptStatus(value: unknown): value is ReceiptStatus {
  return (
    typeof value === "string" &&
    (RECEIPT_STATUSES as readonly string[]).includes(value)
  );
}

/** Only a freshly registered receipt moves to "sent" when it is shared. */
export function shouldMarkAsSent(status: string | null | undefined): boolean {
  return status === "registered";
}

/**
 * Whether the contribution still needs its third party. It has payment data
 * but no receipt number, which is only assigned once the payer is known.
 * Contributions from before receipts existed have neither.
 */
export function isPayerPending(contribution: {
  paymentMethod?: string | null;
  thirdPartyReceiptNumber?: string | null;
}): boolean {
  return !!contribution.paymentMethod && !contribution.thirdPartyReceiptNumber;
}

/** Payer data a receipt cannot be issued without. */
export const REQUIRED_PAYER_FIELDS = [
  "payerDocType",
  "payerDocNumber",
  "payerName",
  "payerAddress",
  "payerMunicipality",
] as const satisfies readonly (keyof PayerFields)[];

/**
 * Whether the lot still lacks payer data that a receipt needs, no matter if
 * it has contributions. Phone and email are optional.
 */
export function isLotPayerPending(lot: Partial<PayerFields>): boolean {
  return REQUIRED_PAYER_FIELDS.some((field) => !lot[field]?.trim());
}

const EMPTY_PAYER: PayerFields = {
  payerDocType: null,
  payerDocNumber: null,
  payerName: null,
  payerAddress: null,
  payerMunicipality: null,
  payerPhone: null,
  payerEmail: null,
};

/** Transfer channels a receiving account can take, from its own data. */
export function accountTransferChannels(account: {
  accountLast4?: string | null;
  breBKey?: string | null;
}): TransferChannel[] {
  const channels: TransferChannel[] = [];
  if (account.accountLast4) channels.push("bank_transfer");
  if (account.breBKey) channels.push("bre_b");
  return channels;
}

const trimmed = (value: unknown) =>
  typeof value === "string" ? value.trim() : "";

const requiredText = (max: number, message: string) =>
  z.preprocess(trimmed, z.string().min(1, message).max(max));

const optionalText = (max: number) =>
  z
    .preprocess(trimmed, z.string().max(max))
    .transform((value) => value || null);

/** Payment method and destination: always known when money is received. */
const paymentShape = {
  paymentMethod: z.enum(PAYMENT_METHODS, {
    message: t.errors.paymentMethodRequired,
  }),
  paymentReference: optionalText(100),
  // Transfers only; ignored for cash. Optional here: the contribution
  // service takes it from the account when that has a single channel.
  transferChannel: z
    .preprocess(trimmed, z.union([z.literal(""), z.enum(TRANSFER_CHANNELS)]))
    .transform((value) => value || null),
  // Transfers: account the money entered. Cash: whose holder received it.
  receivingAccountId: requiredText(50, t.errors.receivingAccountRequired),
  workLocation: optionalText(200).transform(
    (value) => value ?? RECEIPT_WORK_DEFAULTS.workLocation
  ),
  workDescription: optionalText(300).transform(
    (value) => value ?? RECEIPT_WORK_DEFAULTS.workDescription
  ),
};

/** Cash never has a transfer channel, whatever the form sent. */
const dropChannelForCash = <
  T extends { paymentMethod: string; transferChannel: string | null },
>(
  data: T
): T =>
  data.paymentMethod === "cash" ? { ...data, transferChannel: null } : data;

/**
 * Receipt fields of a contribution saved before the third party is known:
 * whatever payer data was sent is discarded, so nobody is recorded as the
 * payer by mistake.
 */
export const PendingPayerReceiptSchema = z
  .object(paymentShape)
  .transform((data) => ({ ...dropChannelForCash(data), ...EMPTY_PAYER }));

/**
 * Fields the contribution form sends for the third-party funds receipt
 * (DIAN evidence). No amount caps are enforced here: that control stays
 * manual.
 */
export const ThirdPartyReceiptSchema = z
  .object({
    payerDocType: z.enum(DOC_TYPES, { message: t.errors.docTypeRequired }),
    payerDocNumber: requiredText(20, t.errors.docNumberInvalid).transform(
      normalizeDocNumber
    ),
    payerName: requiredText(200, t.errors.payerNameRequired),
    payerAddress: requiredText(200, t.errors.addressRequired),
    payerMunicipality: requiredText(100, t.errors.municipalityRequired),
    payerPhone: z
      .preprocess(
        (value) => normalizePhone(trimmed(value)),
        z.string().regex(/^(\d{7,15})?$/, t.errors.phoneInvalid)
      )
      .transform((value) => value || null),
    payerEmail: z
      .preprocess(
        trimmed,
        z.union([z.literal(""), z.email(t.errors.emailInvalid)])
      )
      .transform((value) => value || null),
    ...paymentShape,
  })
  .superRefine((data, ctx) => {
    if (
      data.payerDocType &&
      data.payerDocNumber &&
      !isValidDocNumber(data.payerDocType, data.payerDocNumber)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["payerDocNumber"],
        message: t.errors.docNumberInvalid,
      });
    }
  })
  .transform(dropChannelForCash);

export type ThirdPartyReceiptInput = z.infer<typeof ThirdPartyReceiptSchema>;

/**
 * Receipt data as stored on the contribution: bank, last digits, Bre-B key
 * and holder are a snapshot of the receiving account, so issued receipts
 * never change. The payer is empty while it is pending.
 */
export type ThirdPartyReceiptData = Omit<
  ThirdPartyReceiptInput,
  keyof PayerFields
> &
  PayerFields & {
    receivingBank: string | null;
    accountLast4: string | null;
    receivingBreBKey: string | null;
    receivingHolderName: string | null;
    receivingHolderDocType: string | null;
    receivingHolderDocNumber: string | null;
  };

/**
 * Default payer stored on a lot. Every field is optional (lots can exist
 * without one), but whatever is filled in must be valid.
 */
export const LotPayerSchema = z
  .object({
    payerDocType: z
      .preprocess(trimmed, z.union([z.literal(""), z.enum(DOC_TYPES)]))
      .transform((value) => value || null),
    payerDocNumber: optionalText(20).transform((value) =>
      value ? normalizeDocNumber(value) : null
    ),
    payerName: optionalText(200),
    payerAddress: optionalText(200),
    payerMunicipality: optionalText(100),
    payerPhone: z
      .preprocess(
        (value) => normalizePhone(trimmed(value)),
        z.string().regex(/^(\d{7,15})?$/, t.errors.phoneInvalid)
      )
      .transform((value) => value || null),
    payerEmail: z
      .preprocess(
        trimmed,
        z.union([z.literal(""), z.email(t.errors.emailInvalid)])
      )
      .transform((value) => value || null),
  })
  .superRefine((data, ctx) => {
    if (data.payerDocNumber && !data.payerDocType) {
      ctx.addIssue({
        code: "custom",
        path: ["payerDocType"],
        message: t.errors.docTypeRequired,
      });
    } else if (
      data.payerDocType &&
      data.payerDocNumber &&
      !isValidDocNumber(data.payerDocType, data.payerDocNumber)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["payerDocNumber"],
        message: t.errors.docNumberInvalid,
      });
    }
  });

export const PAYER_FORM_FIELDS = [
  "payerDocType",
  "payerDocNumber",
  "payerName",
  "payerAddress",
  "payerMunicipality",
  "payerPhone",
  "payerEmail",
] as const;

export function readPayerFormData(
  formData: FormData
): Record<(typeof PAYER_FORM_FIELDS)[number], FormDataEntryValue | null> {
  return Object.fromEntries(
    PAYER_FORM_FIELDS.map((field) => [field, formData.get(field)])
  ) as Record<(typeof PAYER_FORM_FIELDS)[number], FormDataEntryValue | null>;
}

export const THIRD_PARTY_FORM_FIELDS = [
  "payerDocType",
  "payerDocNumber",
  "payerName",
  "payerAddress",
  "payerMunicipality",
  "payerPhone",
  "payerEmail",
  "paymentMethod",
  "paymentReference",
  "transferChannel",
  "receivingAccountId",
  "workLocation",
  "workDescription",
] as const;

export function readThirdPartyFormData(
  formData: FormData
): Record<(typeof THIRD_PARTY_FORM_FIELDS)[number], FormDataEntryValue | null> {
  return Object.fromEntries(
    THIRD_PARTY_FORM_FIELDS.map((field) => [field, formData.get(field)])
  ) as Record<
    (typeof THIRD_PARTY_FORM_FIELDS)[number],
    FormDataEntryValue | null
  >;
}

/** Whether the form carries any third-party data at all. */
export function hasThirdPartyData(formData: FormData): boolean {
  return THIRD_PARTY_FORM_FIELDS.some((field) => {
    const value = formData.get(field);
    return typeof value === "string" && value.trim() !== "";
  });
}

export function pickPayerFields(data: PayerFields): PayerFields {
  return {
    payerDocType: data.payerDocType,
    payerDocNumber: data.payerDocNumber,
    payerName: data.payerName,
    payerAddress: data.payerAddress,
    payerMunicipality: data.payerMunicipality,
    payerPhone: data.payerPhone,
    payerEmail: data.payerEmail,
  };
}

export function docTypeLabel(docType: string | null | undefined): string {
  return docType && docType in t.docTypes
    ? t.docTypes[docType as DocType]
    : docType || "";
}

/**
 * Document as printed on the receipt: "C.C. 8.060.571". Cédulas get
 * thousands separators; other document types are printed as stored.
 */
export function formatDocId(
  docType: string | null | undefined,
  docNumber: string | null | undefined
): string {
  if (!docNumber) return "";
  const number =
    docType === "CC" && /^\d+$/.test(docNumber)
      ? docNumber.replace(/\B(?=(\d{3})+(?!\d))/g, ".")
      : docNumber;
  return [docTypeLabel(docType), number].filter(Boolean).join(" ");
}

export function receiptStatusLabel(status: string | null | undefined): string {
  return isReceiptStatus(status) ? t.statuses[status] : "";
}

export interface ReceiptCsvRow {
  date: string;
  payerDocType: string | null;
  payerDocNumber: string | null;
  payerName: string | null;
  payerAddress: string | null;
  payerMunicipality: string | null;
  amount: number;
  lotNumber: string;
  receiptNumber: string | null;
  status: string | null;
}

const csvCell = (value: string | number | null) =>
  `"${String(value ?? "").replace(/"/g, '""')}"`;

/** CSV (with BOM so Excel reads accents) for the exógena 1647 report. */
export function buildReceiptsCsv(rows: ReceiptCsvRow[]): string {
  const headers = [
    translations.labels.date,
    t.docType,
    t.docNumber,
    t.payerName,
    t.address,
    t.municipality,
    translations.labels.amount,
    translations.labels.lot,
    t.receiptNumber,
    t.receiptStatus,
  ];
  const lines = rows.map((row) =>
    [
      row.date,
      docTypeLabel(row.payerDocType),
      row.payerDocNumber,
      row.payerName,
      row.payerAddress,
      row.payerMunicipality,
      row.amount,
      row.lotNumber,
      row.receiptNumber,
      receiptStatusLabel(row.status),
    ]
      .map(csvCell)
      .join(",")
  );
  return "﻿" + [headers.map(csvCell).join(","), ...lines].join("\n");
}
