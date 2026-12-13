export const DOC_TYPES = ["CC", "NIT", "CE", "PASSPORT"] as const;
export type DocType = (typeof DOC_TYPES)[number];

export const PAYMENT_METHODS = ["transfer", "deposit"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const RECEIPT_STATUSES = [
  "registered",
  "receipt_sent",
  "signed",
] as const;
export type ReceiptStatus = (typeof RECEIPT_STATUSES)[number];

/** Third party (payer) identification and contact data. */
export interface PayerFields {
  payerDocType: string | null;
  payerDocNumber: string | null;
  payerName: string | null;
  payerAddress: string | null;
  payerMunicipality: string | null;
  payerPhone: string | null;
  payerEmail: string | null;
}

/** Bank deposit, destination and receipt tracking stored on a contribution. */
export interface ThirdPartyReceiptFields extends PayerFields {
  paymentMethod: string | null;
  paymentReference: string | null;
  receivingBank: string | null;
  accountLast4: string | null;
  workLocation: string | null;
  workDescription: string | null;
  thirdPartyReceiptNumber: string | null;
  thirdPartyReceiptStatus: string | null;
  signedReceiptFileId: string | null;
  signedReceiptFileUrl: string | null;
  signedReceiptFileName: string | null;
  signedReceiptAt: string | null;
}
