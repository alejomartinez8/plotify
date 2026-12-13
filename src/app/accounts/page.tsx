import { requireAdmin } from "@/lib/auth";
import { getReceivingAccountsWithTotals } from "@/lib/database/receiving-accounts";
import { getReceiptsByAccount } from "@/lib/database/contributions";
import ReceivingAccountManagement from "@/components/admin/ReceivingAccountManagement";
import ErrorLayout from "@/components/layout/ErrorLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Wallet } from "lucide-react";
import { translations } from "@/lib/translations";

export default async function AccountsPage() {
  try {
    await requireAdmin();
  } catch {
    return (
      <ErrorLayout
        title={translations.errors.access.title}
        message={translations.errors.access.noPermission}
        error={translations.errors.unknown}
      />
    );
  }

  let accounts: Awaited<ReturnType<typeof getReceivingAccountsWithTotals>>;
  let receiptsByAccount: Awaited<ReturnType<typeof getReceiptsByAccount>>;
  try {
    [accounts, receiptsByAccount] = await Promise.all([
      getReceivingAccountsWithTotals(),
      getReceiptsByAccount(),
    ]);
  } catch (error) {
    return (
      <ErrorLayout
        title={translations.receivingAccounts.title}
        message={translations.errors.database}
        error={
          error instanceof Error ? error.message : translations.errors.unknown
        }
      />
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wallet className="h-5 w-5" />
            {translations.receivingAccounts.title}
          </CardTitle>
          <p className="text-sm text-gray-600">
            {translations.receivingAccounts.description}
          </p>
        </CardHeader>
        <CardContent>
          <ReceivingAccountManagement
            accounts={accounts}
            receiptsByAccount={receiptsByAccount}
          />
        </CardContent>
      </Card>
    </div>
  );
}
