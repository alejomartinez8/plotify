"use client";

import { useRouter, useSearchParams } from "next/navigation";
import type { ContributionWithLot } from "@/lib/database/contributions";
import {
  ReceiptStatus,
  RECEIPT_STATUSES,
} from "@/types/third-party-receipt.types";
import { translations } from "@/lib/translations";
import { formatCurrency, formatDateForDisplay } from "@/lib/utils";
import { docTypeLabel } from "@/lib/third-party-receipt";
import { ReceivingAccount } from "@/types/receiving-accounts.types";
import { exportReceiptsAction } from "@/lib/actions/third-party-receipt-actions";
import { ExportButton } from "@/components/shared/ExportButton";
import ReceiptStatusBadge from "@/components/shared/ReceiptStatusBadge";
import ReceiptActions from "@/components/shared/ReceiptActions";
import PayerPendingNotice from "@/components/shared/PayerPendingNotice";
import { Card, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/Select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/Table";

const t = translations.thirdPartyReceipt;
const ALL = "all";

interface ReceiptsViewProps {
  contributions: ContributionWithLot[];
  from: string;
  to: string;
  status: ReceiptStatus | null;
  accounts?: ReceivingAccount[];
  receivingAccountId?: string | null;
  isRangeValid: boolean;
  /** Contributions left out of this list because they have no payer yet. */
  pendingPayerCount?: number;
}

export default function ReceiptsView({
  contributions,
  from,
  to,
  status,
  accounts = [],
  receivingAccountId = null,
  isRangeValid,
  pendingPayerCount = 0,
}: ReceiptsViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const updateParam = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value) params.set(key, value);
    else params.delete(key);
    router.replace(`?${params.toString()}`, { scroll: false });
  };

  const total = contributions.reduce((sum, c) => sum + c.amount, 0);
  const headClass =
    "bg-muted/50 border-border border-b-2 px-4 py-3 text-left font-semibold";

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">{t.pageTitle}</h1>
          <p className="text-muted-foreground text-sm">{t.pageSubtitle}</p>
        </div>
        <ExportButton
          onExport={() =>
            exportReceiptsAction({ from, to, status, receivingAccountId })
          }
        >
          {t.exportCsv}
        </ExportButton>
      </div>

      <PayerPendingNotice count={pendingPayerCount} />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-2">
          <Label htmlFor="from">{t.dateFrom}</Label>
          <Input
            type="date"
            id="from"
            value={from}
            onChange={(e) => updateParam("from", e.target.value || null)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="to">{t.dateTo}</Label>
          <Input
            type="date"
            id="to"
            value={to}
            onChange={(e) => updateParam("to", e.target.value || null)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="status">{t.receiptStatus}</Label>
          <Select
            value={status ?? ALL}
            onValueChange={(value) =>
              updateParam("status", value === ALL ? null : value)
            }
          >
            <SelectTrigger id="status" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t.allStatuses}</SelectItem>
              {RECEIPT_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {t.statuses[s]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="account">{t.receivingAccount}</Label>
          <Select
            value={receivingAccountId ?? ALL}
            onValueChange={(value) =>
              updateParam("account", value === ALL ? null : value)
            }
          >
            <SelectTrigger id="account" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t.allAccounts}</SelectItem>
              {accounts.map((account) => (
                <SelectItem key={account.id} value={account.id}>
                  {account.bankName}
                  {account.accountLast4
                    ? ` ****${account.accountLast4}`
                    : account.breBKey
                      ? ` · ${account.breBKey}`
                      : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {!isRangeValid && (
        <p className="text-destructive mb-4 text-sm">
          {t.errors.dateRangeInvalid}
        </p>
      )}

      <Card className="mb-6 shadow-sm">
        <CardContent className="flex flex-wrap items-baseline justify-between gap-2 p-6">
          <div>
            <p className="text-muted-foreground text-sm">{t.totalCollected}</p>
            <p
              className="text-3xl font-bold text-emerald-600"
              data-testid="receipts-total"
            >
              {formatCurrency(total)}
            </p>
          </div>
          <p className="text-muted-foreground text-sm">
            {t.receiptsCount}: {contributions.length}
          </p>
        </CardContent>
      </Card>

      <Card className="shadow-sm">
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className={headClass}>{t.receiptNumber}</TableHead>
                <TableHead className={headClass}>
                  {translations.labels.date}
                </TableHead>
                <TableHead className={headClass}>{t.docType}</TableHead>
                <TableHead className={headClass}>{t.docNumber}</TableHead>
                <TableHead className={headClass}>{t.payerName}</TableHead>
                <TableHead className={headClass}>{t.address}</TableHead>
                <TableHead className={headClass}>{t.municipality}</TableHead>
                <TableHead className={`${headClass} text-right`}>
                  {translations.labels.amount}
                </TableHead>
                <TableHead className={headClass}>
                  {translations.labels.lot}
                </TableHead>
                <TableHead className={headClass}>{t.receiptStatus}</TableHead>
                <TableHead className={headClass}>
                  {translations.labels.actions}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {contributions.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="px-4 py-3 font-medium whitespace-nowrap">
                    {c.thirdPartyReceiptNumber}
                  </TableCell>
                  <TableCell className="px-4 py-3 whitespace-nowrap">
                    {formatDateForDisplay(c.date)}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    {docTypeLabel(c.payerDocType)}
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    {c.payerDocNumber}
                  </TableCell>
                  <TableCell className="px-4 py-3">{c.payerName}</TableCell>
                  <TableCell className="px-4 py-3">{c.payerAddress}</TableCell>
                  <TableCell className="px-4 py-3">
                    {c.payerMunicipality}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-right font-semibold whitespace-nowrap text-emerald-600">
                    {formatCurrency(c.amount)}
                  </TableCell>
                  <TableCell className="px-4 py-3">{c.lot.lotNumber}</TableCell>
                  <TableCell className="px-4 py-3">
                    <ReceiptStatusBadge status={c.thirdPartyReceiptStatus} />
                  </TableCell>
                  <TableCell className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <ReceiptActions
                        contribution={c}
                        lotNumber={c.lot.lotNumber}
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {contributions.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={11}
                    className="text-muted-foreground px-4 py-12 text-center"
                  >
                    {t.noReceipts}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
