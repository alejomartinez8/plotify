"use client";

import { useRef, useState } from "react";
import { MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Label } from "@/components/ui/Label";
import { LotDebtDetail } from "@/types/quotas.types";
import { Contribution } from "@/types/contributions.types";
import { QuotaLineStatus } from "@/lib/utils";
import { filterReportByYear, generateLotReport } from "@/lib/whatsapp-reports";
import { translations } from "@/lib/translations";

const t = translations.whatsapp;

interface WhatsAppLotReportButtonProps {
  lotNumber: string;
  owner: string;
  debtDetail: LotDebtDetail;
  quotaBreakdown: QuotaLineStatus[];
  contributions: Contribution[];
}

type CopyStatus = "idle" | "copied" | "error";

const CURRENT_YEAR = new Date().getFullYear();

export default function WhatsAppLotReportButton({
  lotNumber,
  owner,
  debtDetail,
  quotaBreakdown,
  contributions,
}: WhatsAppLotReportButtonProps) {
  const [status, setStatus] = useState<CopyStatus>("idle");
  const [currentYearOnly, setCurrentYearOnly] = useState(true);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const filtered = currentYearOnly
    ? filterReportByYear(quotaBreakdown, contributions, CURRENT_YEAR)
    : { quotaBreakdown, contributions };

  async function handleClick() {
    const text = generateLotReport(lotNumber, owner, debtDetail, filtered.quotaBreakdown, filtered.contributions);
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
        : t.lotReportCopy;

  return (
    <div className="flex flex-col items-end gap-1.5">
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
      <div className="flex items-center gap-1.5">
        <Checkbox
          id="whatsapp-year-filter"
          checked={currentYearOnly}
          onCheckedChange={(checked) => setCurrentYearOnly(!!checked)}
        />
        <Label
          htmlFor="whatsapp-year-filter"
          className="text-muted-foreground cursor-pointer text-xs"
        >
          {t.lotReportCurrentYearOnly} ({CURRENT_YEAR})
        </Label>
      </div>
    </div>
  );
}
