import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/utils";
import { isReceiptStatus, receiptStatusLabel } from "@/lib/third-party-receipt";
import { ReceiptStatus } from "@/types/third-party-receipt.types";

const STATUS_CLASSES: Record<ReceiptStatus, string> = {
  registered: "bg-slate-50 text-slate-700 border-slate-200",
  receipt_sent: "bg-sky-50 text-sky-700 border-sky-200",
  signed: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

export default function ReceiptStatusBadge({
  status,
  className,
}: {
  status: string | null | undefined;
  className?: string;
}) {
  if (!isReceiptStatus(status)) return null;
  return (
    <Badge
      variant="outline"
      className={cn("rounded-full", STATUS_CLASSES[status], className)}
    >
      {receiptStatusLabel(status)}
    </Badge>
  );
}
