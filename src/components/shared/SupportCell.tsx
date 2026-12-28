import { FileText } from "lucide-react";
import { Contribution } from "@/types/contributions.types";
import { translations } from "@/lib/translations";

/** Payment proof (file) with the transaction reference below it. */
export default function SupportCell({
  contribution,
}: {
  contribution: Contribution;
}) {
  const reference = contribution.receiptNumber || contribution.paymentReference;

  if (!contribution.receiptFileUrl && !reference) {
    return <span className="text-muted-foreground">—</span>;
  }

  return (
    <div className="text-muted-foreground flex flex-col items-start gap-1 text-xs">
      {contribution.receiptFileUrl && (
        <a
          href={contribution.receiptFileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded bg-green-100 p-1 transition-colors hover:bg-green-200"
          title={translations.actions.viewReceipt}
          aria-label={translations.actions.viewReceipt}
        >
          <FileText className="h-3.5 w-3.5 text-green-600" />
        </a>
      )}
      {reference && (
        <span className="max-w-28 truncate" title={reference}>
          {reference}
        </span>
      )}
    </div>
  );
}
