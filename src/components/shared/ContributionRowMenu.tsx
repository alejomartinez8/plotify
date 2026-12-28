"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Edit,
  FileCheck2,
  FileDown,
  FileSignature,
  History,
  Loader2,
  MoreVertical,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { Contribution } from "@/types/contributions.types";
import { translations } from "@/lib/translations";
import { useShareReceipt } from "@/hooks/useShareReceipt";
import { Button } from "@/components/ui/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import SignedReceiptModal from "@/components/modals/SignedReceiptModal";

const t = translations.thirdPartyReceipt;

interface ContributionRowMenuProps {
  contribution: Contribution;
  lotNumber?: string;
  /** Admins also get the third-party receipt actions */
  isAdmin?: boolean;
  onViewHistory?: () => void;
  onApprove?: () => void;
  onUnapprove?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

/** All the actions of a contribution row. Omitted callbacks are not shown. */
export default function ContributionRowMenu({
  contribution,
  lotNumber,
  isAdmin = false,
  onViewHistory,
  onApprove,
  onUnapprove,
  onEdit,
  onDelete,
}: ContributionRowMenuProps) {
  const [isUploading, setIsUploading] = useState(false);
  const receiptNumber = contribution.thirdPartyReceiptNumber;
  const { isLoading, shareReceipt } = useShareReceipt({
    contributionId: contribution.id,
    receiptNumber: receiptNumber ?? "",
    status: contribution.thirdPartyReceiptStatus,
  });
  const hasReceiptActions = isAdmin && !!receiptNumber;
  const hasOtherActions =
    onViewHistory || onApprove || onUnapprove || onEdit || onDelete;

  return (
    <>
      {/* Not modal: its items open dialogs, which manage focus themselves */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0"
            disabled={isLoading}
            aria-label={translations.actions.openMenu}
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <MoreVertical className="h-4 w-4" />
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {hasReceiptActions && (
            <>
              <DropdownMenuItem onSelect={shareReceipt}>
                <FileDown />
                {t.shareReceipt}
              </DropdownMenuItem>
              {contribution.signedReceiptFileUrl && (
                <DropdownMenuItem
                  onSelect={() =>
                    window.open(contribution.signedReceiptFileUrl!, "_blank")
                  }
                >
                  <FileCheck2 />
                  {t.viewSigned}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={() => setIsUploading(true)}>
                <FileSignature />
                {t.uploadSigned}
              </DropdownMenuItem>
              {hasOtherActions && <DropdownMenuSeparator />}
            </>
          )}
          {onViewHistory && (
            <DropdownMenuItem onSelect={onViewHistory}>
              <History />
              {translations.actions.viewHistory}
            </DropdownMenuItem>
          )}
          {onApprove && (
            <DropdownMenuItem onSelect={onApprove}>
              <CheckCircle2 />
              {translations.actions.approve}
            </DropdownMenuItem>
          )}
          {onUnapprove && (
            <DropdownMenuItem onSelect={onUnapprove}>
              <RotateCcw />
              {translations.actions.unapprove}
            </DropdownMenuItem>
          )}
          {onEdit && (
            <DropdownMenuItem onSelect={onEdit}>
              <Edit />
              {translations.actions.edit}
            </DropdownMenuItem>
          )}
          {onDelete && (
            <DropdownMenuItem variant="destructive" onSelect={onDelete}>
              <Trash2 />
              {translations.actions.delete}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {isUploading && (
        <SignedReceiptModal
          contribution={contribution}
          lotNumber={lotNumber}
          onClose={() => setIsUploading(false)}
        />
      )}
    </>
  );
}
