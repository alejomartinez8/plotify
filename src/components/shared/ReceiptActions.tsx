"use client";

import { useState } from "react";
import { FileSignature, FileCheck2 } from "lucide-react";
import { Contribution } from "@/types/contributions.types";
import { translations } from "@/lib/translations";
import { Button } from "@/components/ui/Button";
import ShareReceiptButton from "@/components/shared/ShareReceiptButton";
import SignedReceiptModal from "@/components/modals/SignedReceiptModal";

const t = translations.thirdPartyReceipt;

/** Row actions for a contribution's third-party receipt (admin only). */
export default function ReceiptActions({
  contribution,
  lotNumber,
}: {
  contribution: Contribution;
  lotNumber?: string;
}) {
  const [isUploading, setIsUploading] = useState(false);

  if (!contribution.thirdPartyReceiptNumber) return null;

  return (
    <>
      <ShareReceiptButton
        contributionId={contribution.id}
        receiptNumber={contribution.thirdPartyReceiptNumber}
        status={contribution.thirdPartyReceiptStatus}
      />
      {contribution.signedReceiptFileUrl && (
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0 text-emerald-600 hover:bg-emerald-50"
          onClick={() =>
            window.open(contribution.signedReceiptFileUrl!, "_blank")
          }
          title={t.viewSigned}
          aria-label={t.viewSigned}
        >
          <FileCheck2 className="h-4 w-4" />
        </Button>
      )}
      <Button
        variant="ghost"
        size="sm"
        className="hover:bg-muted h-8 w-8 p-0"
        onClick={() => setIsUploading(true)}
        title={t.uploadSigned}
        aria-label={t.uploadSigned}
      >
        <FileSignature className="h-4 w-4" />
      </Button>
      {isUploading && (
        <SignedReceiptModal
          contribution={contribution}
          lotNumber={lotNumber}
          onClose={() => setIsUploading(false)}
        />
      )}
    </>
  );
}
