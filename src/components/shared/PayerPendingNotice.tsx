import Link from "next/link";
import { translations } from "@/lib/translations";

const t = translations.thirdPartyReceipt;

/**
 * Tells the admin how many contributions still need their third party, with
 * a link to the list of them (or back to all when it is already showing).
 */
export default function PayerPendingNotice({
  count,
  isFiltered = false,
}: {
  count: number;
  isFiltered?: boolean;
}) {
  if (count === 0 && !isFiltered) return null;
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
      <p>
        <span className="font-semibold">{t.payerPendingCount(count)}.</span>{" "}
        {t.payerPendingNotice}
      </p>
      <Link
        href={isFiltered ? "/income" : "/income?payer=pending"}
        className="font-medium underline"
      >
        {isFiltered ? t.payerPendingShowAll : t.payerPendingShow}
      </Link>
    </div>
  );
}
