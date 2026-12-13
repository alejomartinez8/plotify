export const DOC_TYPES = ["CC", "NIT", "CE", "PASSPORT"] as const;
export type DocType = (typeof DOC_TYPES)[number];

export const PAYMENT_METHODS = ["transfer", "cash"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

/** How a transfer arrived: regular bank transfer or Bre-B (by key). */
export const TRANSFER_CHANNELS = ["bank_transfer", "bre_b"] as const;
export type TransferChannel = (typeof TRANSFER_CHANNELS)[number];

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

/** Payment method, destination and receipt tracking stored on a contribution. */
export interface ThirdPartyReceiptFields extends PayerFields {
  paymentMethod: string | null;
  paymentReference: string | null;
  transferChannel: string | null;
  receivingAccountId: string | null;
  receivingBank: string | null;
  accountLast4: string | null;
  receivingBreBKey: string | null;
  receivingHolderName: string | null;
  receivingHolderDocType: string | null;
  receivingHolderDocNumber: string | null;
  workLocation: string | null;
  workDescription: string | null;
  thirdPartyReceiptNumber: string | null;
  thirdPartyReceiptStatus: string | null;
  signedReceiptFileId: string | null;
  signedReceiptFileUrl: string | null;
  signedReceiptFileName: string | null;
  signedReceiptAt: string | null;
}
