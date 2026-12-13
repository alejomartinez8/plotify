import type { ReceivingAccount as PrismaReceivingAccount } from "@prisma/client";
import prisma from "@/lib/prisma";
import {
  AccountType,
  BreBKeyType,
  ReceivingAccount,
  ReceivingAccountInput,
  ReceivingAccountWithTotals,
} from "@/types/receiving-accounts.types";

function toReceivingAccount(account: PrismaReceivingAccount): ReceivingAccount {
  return {
    id: account.id,
    bankName: account.bankName,
    accountType: account.accountType as AccountType,
    accountLast4: account.accountLast4,
    breBKeyType: account.breBKeyType as BreBKeyType | null,
    breBKey: account.breBKey,
    holderName: account.holderName,
    holderDocType: account.holderDocType,
    holderDocNumber: account.holderDocNumber,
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

/**
 * Accounts with how much was received in each one (sum and count of the
 * contributions linked to it).
 */
export async function getReceivingAccountsWithTotals(): Promise<
  ReceivingAccountWithTotals[]
> {
  const [accounts, totals] = await Promise.all([
    getReceivingAccounts(),
    prisma.contribution.groupBy({
      by: ["receivingAccountId"],
      // Cash is handed to the holder, it does not enter the account
      where: {
        receivingAccountId: { not: null },
        OR: [{ paymentMethod: null }, { paymentMethod: { not: "cash" } }],
      },
      _sum: { amount: true },
      _count: { _all: true },
    }),
  ]);
  const byAccount = new Map(totals.map((row) => [row.receivingAccountId, row]));
  return accounts.map((account) => {
    const row = byAccount.get(account.id);
    return {
      ...account,
      totalReceived: row?._sum.amount ?? 0,
      contributionsCount: row?._count._all ?? 0,
    };
  });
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
