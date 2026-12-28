"use client";

import { FileDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { translations } from "@/lib/translations";
import { useShareReceipt } from "@/hooks/useShareReceipt";

const t = translations.thirdPartyReceipt;

interface ShareReceiptButtonProps {
  contributionId: number;
  receiptNumber: string;
  status: string | null | undefined;
  showLabel?: boolean;
}

/** Shares or downloads the receipt PDF. */
export default function ShareReceiptButton({
  contributionId,
  receiptNumber,
  status,
  showLabel = false,
}: ShareReceiptButtonProps) {
  const { isLoading, shareReceipt } = useShareReceipt({
    contributionId,
    receiptNumber,
    status,
  });

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={shareReceipt}
      disabled={isLoading}
      className={showLabel ? "h-8" : "h-8 w-8 p-0"}
      title={t.shareReceipt}
      aria-label={t.shareReceipt}
    >
      {isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <FileDown className="h-4 w-4" />
      )}
      {showLabel && <span>{t.shareReceipt}</span>}
    </Button>
  );
}
