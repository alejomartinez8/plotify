import { requireAdmin } from "@/lib/auth";
import {
  countPendingPayers,
  getContributionsWithReceipts,
} from "@/lib/database/contributions";
import { getReceivingAccounts } from "@/lib/database/receiving-accounts";
import { isReceiptStatus } from "@/lib/third-party-receipt";
import ReceiptsView from "@/components/shared/ReceiptsView";
import ErrorLayout from "@/components/layout/ErrorLayout";
import { translations } from "@/lib/translations";

interface ReceiptsPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function readDate(value: string | string[] | undefined): string | null {
  return typeof value === "string" && DATE_PATTERN.test(value) ? value : null;
}

export default async function ReceiptsPage({
  searchParams,
}: ReceiptsPageProps) {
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

  const params = await searchParams;
  // Default range: the current calendar year (exógena is reported yearly)
  const year = new Date().getFullYear();
  const from = readDate(params.from) ?? `${year}-01-01`;
  const to = readDate(params.to) ?? `${year}-12-31`;
  const status = isReceiptStatus(params.status) ? params.status : null;
  const receivingAccountId =
    typeof params.account === "string" && params.account
      ? params.account
      : null;

  let contributions: Awaited<ReturnType<typeof getContributionsWithReceipts>>;
  let accounts: Awaited<ReturnType<typeof getReceivingAccounts>>;
  let pendingPayerCount: number;
  try {
    [contributions, accounts, pendingPayerCount] = await Promise.all([
      from <= to
        ? getContributionsWithReceipts({ from, to, status, receivingAccountId })
        : Promise.resolve([]),
      getReceivingAccounts(),
      countPendingPayers(),
    ]);
  } catch (error) {
    return (
      <ErrorLayout
        title={translations.thirdPartyReceipt.pageTitle}
        message={translations.errors.database}
        error={
          error instanceof Error ? error.message : translations.errors.unknown
        }
      />
    );
  }

  return (
    <ReceiptsView
      contributions={contributions}
      from={from}
      to={to}
      status={status}
      accounts={accounts}
      receivingAccountId={receivingAccountId}
      isRangeValid={from <= to}
      pendingPayerCount={pendingPayerCount}
    />
  );
}
