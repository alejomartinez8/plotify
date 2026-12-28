"use client";

import { Contribution } from "@/types/contributions.types";
import ReceiptStatusBadge from "@/components/shared/ReceiptStatusBadge";
import PayerPendingBadge from "@/components/shared/PayerPendingBadge";
import { isPayerPending } from "@/lib/third-party-receipt";

/**
 * "Recibo" column: the third-party receipt number and status on one
 * line. Its actions live in the row menu.
 */
export default function ThirdPartyReceiptCell({
  contribution,
}: {
  contribution: Contribution;
}) {
  if (isPayerPending(contribution)) return <PayerPendingBadge />;
  if (!contribution.thirdPartyReceiptNumber) {
    return <span className="text-muted-foreground">—</span>;
  }

  return (
    <div className="flex items-center gap-1.5 text-xs whitespace-nowrap">
      <span className="font-medium">
        {contribution.thirdPartyReceiptNumber}
      </span>
      <ReceiptStatusBadge status={contribution.thirdPartyReceiptStatus} />
    </div>
  );
}
