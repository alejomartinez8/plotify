import { AlertTriangle } from "lucide-react";
import { translations } from "@/lib/translations";

/** Warns that the lot does not have its third party's data yet. */
export default function LotPayerPendingIcon() {
  const label = translations.thirdPartyReceipt.payerPending;
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className="inline-flex flex-shrink-0 text-amber-600"
    >
      <AlertTriangle className="h-4 w-4" aria-hidden="true" />
    </span>
  );
}
