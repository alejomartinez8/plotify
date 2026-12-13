export const ACCOUNT_TYPES = ["savings", "checking"] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

/** Bank account where third-party contributions are received. */
export interface ReceivingAccount {
  id: string;
  bankName: string;
  accountType: AccountType;
  accountLast4: string;
  holderName: string | null;
  active: boolean;
}

export type ReceivingAccountInput = Omit<ReceivingAccount, "id">;

/** Account with the totals of the contributions received in it. */
export interface ReceivingAccountWithTotals extends ReceivingAccount {
  totalReceived: number;
  contributionsCount: number;
}
