"use client";

import Link from "next/link";
import type { ContributionWithLot } from "@/lib/database/contributions";
import { translations } from "@/lib/translations";
import { formatCurrency, formatDateForDisplay } from "@/lib/utils";
import ReceiptStatusBadge from "@/components/shared/ReceiptStatusBadge";
import ReceiptActions from "@/components/shared/ReceiptActions";
import PayerPendingBadge from "@/components/shared/PayerPendingBadge";
import { isPayerPending } from "@/lib/third-party-receipt";

const t = translations.receivingAccounts;

/** Receipts of the transfers received in one account, shown inside its row. */
export default function AccountReceiptsList({
  accountId,
  receipts,
}: {
  accountId: string;
  receipts: ContributionWithLot[];
}) {
  return (
    <div className="bg-muted/30 rounded-md border">
      {receipts.length === 0 ? (
        <p className="text-muted-foreground p-3 text-center text-sm">
          {t.noAccountReceipts}
        </p>
      ) : (
        <ul className="divide-y">
          {receipts.map((receipt) => (
            <li
              key={receipt.id}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-3 py-2 text-sm"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">
                    {receipt.thirdPartyReceiptNumber}
                  </span>
                  {isPayerPending(receipt) && <PayerPendingBadge />}
                  <ReceiptStatusBadge
                    status={receipt.thirdPartyReceiptStatus}
                  />
                </div>
                <div className="text-muted-foreground text-xs">
                  {formatDateForDisplay(receipt.date)} ·{" "}
                  {translations.labels.lot} {receipt.lot.lotNumber}
                  {receipt.payerName && ` · ${receipt.payerName}`}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold whitespace-nowrap text-emerald-600">
                  {formatCurrency(receipt.amount)}
                </span>
                <div className="flex items-center gap-1">
                  <ReceiptActions
                    contribution={receipt}
                    lotNumber={receipt.lot.lotNumber}
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="border-t px-3 py-2 text-right">
        <Link
          href={`/accounts/receipts?account=${encodeURIComponent(accountId)}`}
          className="text-primary text-sm hover:underline"
        >
          {t.viewInReceipts}
        </Link>
      </div>
    </div>
  );
}
