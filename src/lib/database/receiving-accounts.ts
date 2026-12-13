import type { ReceivingAccount as PrismaReceivingAccount } from "@prisma/client";
import prisma from "@/lib/prisma";
import {
  AccountType,
  ReceivingAccount,
  ReceivingAccountInput,
} from "@/types/receiving-accounts.types";

function toReceivingAccount(account: PrismaReceivingAccount): ReceivingAccount {
  return {
    id: account.id,
    bankName: account.bankName,
    accountType: account.accountType as AccountType,
    accountLast4: account.accountLast4,
    holderName: account.holderName,
    active: account.active,
  };
}

/** All receiving accounts, active ones first. */
export async function getReceivingAccounts(): Promise<ReceivingAccount[]> {
  const accounts = await prisma.receivingAccount.findMany({
    orderBy: [{ active: "desc" }, { bankName: "asc" }],
  });
  return accounts.map(toReceivingAccount);
}

export async function getReceivingAccountById(
  id: string
): Promise<ReceivingAccount | null> {
  const account = await prisma.receivingAccount.findUnique({ where: { id } });
  return account ? toReceivingAccount(account) : null;
}

export async function createReceivingAccount(
  data: ReceivingAccountInput
): Promise<ReceivingAccount> {
  return toReceivingAccount(await prisma.receivingAccount.create({ data }));
}

export async function updateReceivingAccount(
  id: string,
  data: Partial<ReceivingAccountInput>
): Promise<ReceivingAccount> {
  return toReceivingAccount(
    await prisma.receivingAccount.update({ where: { id }, data })
  );
}

/**
 * Deletes an account only when no contribution uses it; used accounts must
 * be deactivated instead so issued receipts keep their reference.
 */
export async function deleteReceivingAccount(id: string): Promise<boolean> {
  const used = await prisma.contribution.count({
    where: { receivingAccountId: id },
  });
  if (used > 0) return false;
  await prisma.receivingAccount.delete({ where: { id } });
  return true;
}
