"use client";

import { Contribution } from "@/types/contributions.types";
import ReceiptStatusBadge from "@/components/shared/ReceiptStatusBadge";
import ReceiptActions from "@/components/shared/ReceiptActions";
import PayerPendingBadge from "@/components/shared/PayerPendingBadge";
import { isPayerPending } from "@/lib/third-party-receipt";

/**
 * "Recibo" column: the third-party receipt number and status, plus its
 * PDF/signature actions for admins. Kept apart from the payment proof.
 */
export default function ThirdPartyReceiptCell({
  contribution,
  lotNumber,
  isAdmin = false,
}: {
  contribution: Contribution;
  lotNumber?: string;
  isAdmin?: boolean;
}) {
  if (isPayerPending(contribution)) return <PayerPendingBadge />;
  if (!contribution.thirdPartyReceiptNumber) {
    return <span className="text-muted-foreground">—</span>;
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-1 text-xs">
        <span className="font-medium whitespace-nowrap">
          {contribution.thirdPartyReceiptNumber}
        </span>
        <ReceiptStatusBadge status={contribution.thirdPartyReceiptStatus} />
      </div>
      {isAdmin && (
        <div className="flex items-center gap-1">
          <ReceiptActions contribution={contribution} lotNumber={lotNumber} />
        </div>
      )}
    </div>
  );
}
