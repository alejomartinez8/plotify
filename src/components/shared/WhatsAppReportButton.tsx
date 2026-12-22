"use client";

import { useRef, useState } from "react";
import { MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { SimpleLotBalance } from "@/types/quotas.types";
import { generateWhatsAppReport } from "@/lib/whatsapp-reports";
import { translations } from "@/lib/translations";

const t = translations.whatsapp;

type CopyStatus = "idle" | "copied" | "error";

interface WhatsAppReportButtonProps {
  lotBalances: SimpleLotBalance[];
  consolidatedBalance: number;
}

export default function WhatsAppReportButton({ lotBalances, consolidatedBalance }: WhatsAppReportButtonProps) {
  const [status, setStatus] = useState<CopyStatus>("idle");
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function handleClick() {
    const text = generateWhatsAppReport(lotBalances, consolidatedBalance);
    try {
      await navigator.clipboard.writeText(text);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      setStatus("copied");
      timeoutRef.current = setTimeout(() => setStatus("idle"), 2000);
    } catch {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      setStatus("error");
      timeoutRef.current = setTimeout(() => setStatus("idle"), 2000);
    }
  }

  const label =
    status === "copied"
      ? t.copied
      : status === "error"
        ? t.copyError
        : t.copyReport;

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleClick}
      className={
        status === "copied"
          ? "border-green-500 text-green-600"
          : status === "error"
            ? "border-red-500 text-red-600"
            : ""
      }
    >
      <MessageSquare className="mr-2 h-4 w-4" />
      {label}
    </Button>
  );
}
