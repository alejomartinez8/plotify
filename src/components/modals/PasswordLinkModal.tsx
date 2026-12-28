"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import { Input } from "@/components/ui/Input";
import { translations } from "@/lib/translations";

interface PasswordLinkModalProps {
  email: string;
  url?: string;
  error?: string | null;
  onClose: () => void;
}

export default function PasswordLinkModal({
  email,
  url,
  error,
  onClose,
}: PasswordLinkModalProps) {
  const t = translations.password;
  const [isCopied, setIsCopied] = useState(false);

  const handleCopy = async () => {
    if (!url) return;
    await navigator.clipboard.writeText(url);
    setIsCopied(true);
  };

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="break-all">{t.linkReady(email)}</DialogTitle>
          <DialogDescription>{t.linkInstructions}</DialogDescription>
        </DialogHeader>
        {url ? (
          <div className="space-y-3">
            <Input
              readOnly
              value={url}
              aria-label={t.linkReady(email)}
              onFocus={(event) => event.target.select()}
            />
            <Button className="w-full" onClick={handleCopy}>
              {isCopied ? t.copied : t.copyLink}
            </Button>
          </div>
        ) : (
          <p role="alert" className="text-destructive text-sm">
            {error || translations.errors.unknown}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
