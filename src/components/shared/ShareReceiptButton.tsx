"use client";

import { useState } from "react";
import { FileDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { translations } from "@/lib/translations";
import { shouldMarkAsSent } from "@/lib/third-party-receipt";
import { markReceiptSentAction } from "@/lib/actions/third-party-receipt-actions";

const t = translations.thirdPartyReceipt;

interface ShareReceiptButtonProps {
  contributionId: number;
  receiptNumber: string;
  status: string | null | undefined;
  showLabel?: boolean;
}

function downloadFile(file: File) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Generates the receipt PDF and opens the native share sheet (WhatsApp on
 * phones); falls back to a download on desktop browsers. A receipt that
 * was only "registered" becomes "receipt sent".
 */
export default function ShareReceiptButton({
  contributionId,
  receiptNumber,
  status,
  showLabel = false,
}: ShareReceiptButtonProps) {
  const [isLoading, setIsLoading] = useState(false);

  const handleClick = async () => {
    setIsLoading(true);
    try {
      const response = await fetch(
        `/api/contributions/${contributionId}/receipt`
      );
      if (!response.ok) throw new Error(t.errors.shareFailed);
      const blob = await response.blob();
      const file = new File([blob], `${receiptNumber}.pdf`, {
        type: "application/pdf",
      });

      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({
            files: [file],
            title: `${t.shareText} ${receiptNumber}`,
          });
        } catch (error) {
          // The user closed the share sheet: nothing was sent.
          if (error instanceof DOMException && error.name === "AbortError") {
            return;
          }
          throw error;
        }
      } else {
        downloadFile(file);
      }

      if (shouldMarkAsSent(status)) {
        await markReceiptSentAction(contributionId);
      }
    } catch (error) {
      console.error("Error sharing receipt:", error);
      alert(t.errors.shareFailed);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={handleClick}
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
