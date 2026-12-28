import { CoverageInfo } from "@/lib/contribution-coverage";
import { Contribution } from "@/types/contributions.types";
import TypeBadge from "@/components/shared/TypeBadge";

/**
 * Type and description in one column. The quotas the contribution covers go
 * first; the text written by hand stays below only when it says something else.
 */
export default function ContributionDescriptionCell({
  contribution,
  coverage,
}: {
  contribution: Contribution;
  coverage?: CoverageInfo;
}) {
  const note = coverage?.repeatsNote ? "" : contribution.description?.trim();

  return (
    <div className="flex min-w-52 items-start gap-2 whitespace-normal">
      <TypeBadge type={contribution.type} className="shrink-0" />
      <div className="min-w-0">
        {coverage && <div className="font-medium">{coverage.text}</div>}
        {note && (
          <div
            className={
              coverage
                ? "text-muted-foreground line-clamp-2 text-xs"
                : "font-medium"
            }
            title={coverage ? note : undefined}
          >
            {note}
          </div>
        )}
      </div>
    </div>
  );
}
