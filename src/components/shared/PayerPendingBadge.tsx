import { Badge } from "@/components/ui/Badge";
import { translations } from "@/lib/translations";

/** Marks a contribution that was saved without its third party. */
export default function PayerPendingBadge() {
  return (
    <Badge
      variant="outline"
      className="rounded-full border-amber-200 bg-amber-50 text-amber-700"
    >
      {translations.thirdPartyReceipt.payerPending}
    </Badge>
  );
}
