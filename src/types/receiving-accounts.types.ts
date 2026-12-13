export const ACCOUNT_TYPES = ["savings", "checking"] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

/** Kinds of Bre-B keys (llaves) accepted by Colombian instant payments. */
export const BRE_B_KEY_TYPES = [
  "phone",
  "email",
  "document",
  "alphanumeric",
  "merchant",
] as const;
export type BreBKeyType = (typeof BRE_B_KEY_TYPES)[number];

/** Bank account where third-party contributions are received. */
export interface ReceivingAccount {
  id: string;
  bankName: string;
  accountType: AccountType;
  accountLast4: string | null;
  breBKeyType: BreBKeyType | null;
  breBKey: string | null;
  holderName: string | null;
  holderDocType: string | null;
  holderDocNumber: string | null;
  active: boolean;
}

export type ReceivingAccountInput = Omit<ReceivingAccount, "id">;

/** Account with the totals of the contributions received in it. */
export interface ReceivingAccountWithTotals extends ReceivingAccount {
  totalReceived: number;
  contributionsCount: number;
}
