import { ApprovalStatus } from "@/types/approvals.types";
import { Badge } from "@/components/ui/Badge";
import { translations } from "@/lib/translations";
import { cn } from "@/lib/utils";

interface ApprovalStatusBadgeProps {
  status: ApprovalStatus;
  className?: string;
  /** Shows only the icon; the text is its tooltip. */
  iconOnly?: boolean;
}

export default function ApprovalStatusBadge({
  status,
  className,
  iconOnly = false,
}: ApprovalStatusBadgeProps) {
  const getStatusIcon = (status: ApprovalStatus) => {
    switch (status) {
      case "approved":
        return "✅";
      default:
        return "⏳";
    }
  };

  const getStatusLabel = (status: ApprovalStatus) => {
    switch (status) {
      case "approved":
        return translations.labels.approved;
      default:
        return translations.labels.pending;
    }
  };

  const getStatusBadgeClasses = (status: ApprovalStatus) => {
    switch (status) {
      case "approved":
        return "bg-emerald-50 text-emerald-700 border-emerald-200 rounded-full";
      default:
        return "bg-amber-50 text-amber-700 border-amber-200 rounded-full";
    }
  };

  if (iconOnly) {
    return (
      <span
        role="img"
        aria-label={getStatusLabel(status)}
        title={getStatusLabel(status)}
      >
        {getStatusIcon(status)}
      </span>
    );
  }

  return (
    <Badge
      variant="outline"
      className={cn(getStatusBadgeClasses(status), className)}
    >
      <span className="text-xs">{getStatusIcon(status)}</span>
      {getStatusLabel(status)}
    </Badge>
  );
}
