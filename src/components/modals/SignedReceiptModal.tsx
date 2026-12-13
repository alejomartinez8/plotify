"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Contribution } from "@/types/contributions.types";
import { translations } from "@/lib/translations";
import { attachSignedReceiptAction } from "@/lib/actions/third-party-receipt-actions";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { FileUpload } from "@/components/ui/FileUpload";

const t = translations.thirdPartyReceipt;

interface SignedReceiptModalProps {
  contribution: Contribution;
  lotNumber?: string;
  onClose: () => void;
}

/** Uploads the receipt signed by the payer and marks it as "signed". */
export default function SignedReceiptModal({
  contribution,
  lotNumber,
  onClose,
}: SignedReceiptModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async () => {
    if (!file) {
      setError(t.errors.fileRequired);
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const uploadData = new FormData();
      uploadData.append("file", file);
      uploadData.append("type", "income");
      uploadData.append("date", contribution.date);
      uploadData.append("amount", String(contribution.amount));
      uploadData.append(
        "receiptNumber",
        `${contribution.thirdPartyReceiptNumber ?? ""}-firmado`
      );
      if (lotNumber) uploadData.append("lotNumber", lotNumber);

      const response = await fetch("/api/upload", {
        method: "POST",
        body: uploadData,
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.details || result.error);
      }

      const saved = await attachSignedReceiptAction({
        id: contribution.id,
        fileId: result.file.id,
        fileUrl: result.file.url,
        fileName: result.file.name,
      });
      if (!saved.success) throw new Error(saved.message ?? undefined);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? err.message
          : translations.errors.unknown
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {t.uploadSignedTitle} {contribution.thirdPartyReceiptNumber}
          </DialogTitle>
          <DialogDescription>{t.uploadSignedHint}</DialogDescription>
        </DialogHeader>
        <FileUpload
          onFileSelect={setFile}
          value={file}
          disabled={isLoading}
          error={error ?? undefined}
        />
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isLoading}>
            {translations.actions.cancel}
          </Button>
          <Button onClick={handleSubmit} disabled={isLoading || !file}>
            {isLoading ? (
              <>
                <Loader2 className="animate-spin" />
                {translations.status.processing}
              </>
            ) : (
              t.uploadSigned
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
