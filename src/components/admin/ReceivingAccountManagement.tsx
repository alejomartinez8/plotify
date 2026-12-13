"use client";

import { useActionState, useState } from "react";
import { ChevronDown, Pencil, Plus, Power, Trash2 } from "lucide-react";
import { translations } from "@/lib/translations";
import {
  ReceivingAccount,
  ReceivingAccountWithTotals,
} from "@/types/receiving-accounts.types";
import {
  createReceivingAccountAction,
  deleteReceivingAccountAction,
  ReceivingAccountState,
  setReceivingAccountActiveAction,
} from "@/lib/actions/receiving-account-actions";
import { Button } from "@/components/ui/Button";
import ConfirmationModal from "@/components/modals/ConfirmationModal";
import ReceivingAccountModal from "@/components/modals/ReceivingAccountModal";
import ReceivingAccountFields from "@/components/admin/ReceivingAccountFields";
import { cn, formatCurrency } from "@/lib/utils";
import { useKeepFormValues } from "@/hooks/useKeepFormValues";
import { formatDocId } from "@/lib/third-party-receipt";
import type { ContributionWithLot } from "@/lib/database/contributions";
import AccountReceiptsList from "@/components/admin/AccountReceiptsList";

const t = translations.receivingAccounts;

interface ReceivingAccountManagementProps {
  accounts: ReceivingAccountWithTotals[];
  receiptsByAccount?: Record<string, ContributionWithLot[]>;
}

export default function ReceivingAccountManagement({
  accounts,
  receiptsByAccount = {},
}: ReceivingAccountManagementProps) {
  const initialState: ReceivingAccountState = { message: null, errors: {} };
  // Changing the key remounts the form, clearing it after a successful save
  const [formKey, setFormKey] = useState(0);
  const [state, formAction, isPending] = useActionState(
    async (prevState: ReceivingAccountState, formData: FormData) => {
      const result = await createReceivingAccountAction(prevState, formData);
      if (result.success) setFormKey((key) => key + 1);
      return result;
    },
    initialState
  );
  const handleSubmit = useKeepFormValues(formAction);
  const [editing, setEditing] = useState<ReceivingAccount | null>(null);
  const [deleting, setDeleting] = useState<ReceivingAccount | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [listMessage, setListMessage] = useState<ReceivingAccountState | null>(
    null
  );

  const handleToggle = async (account: ReceivingAccount) => {
    setListMessage(
      await setReceivingAccountActiveAction(account.id, !account.active)
    );
  };

  const handleDeleteConfirm = async () => {
    if (!deleting) return;
    setIsDeleting(true);
    try {
      setListMessage(await deleteReceivingAccountAction(deleting.id));
    } finally {
      setIsDeleting(false);
      setDeleting(null);
    }
  };

  const feedback = listMessage ?? state;

  return (
    <div className="space-y-6">
      <form
        key={formKey}
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end"
      >
        <input type="hidden" name="active" value="on" />
        <ReceivingAccountFields
          idPrefix="new-account"
          errors={state.errors}
          disabled={isPending}
        />
        <Button type="submit" className="h-9" disabled={isPending}>
          <Plus className="h-4 w-4" />
          {t.add}
        </Button>
      </form>

      {feedback.message && (
        <div
          className={cn(
            "text-sm",
            feedback.success ? "text-emerald-600" : "text-destructive"
          )}
        >
          {feedback.message}
        </div>
      )}

      {accounts.length > 0 && (
        <div className="flex justify-between rounded-md border bg-gray-50 p-3 text-sm">
          <span>{t.grandTotal}</span>
          <span className="font-semibold">
            {formatCurrency(
              accounts.reduce((sum, account) => sum + account.totalReceived, 0)
            )}
          </span>
        </div>
      )}

      <div className="divide-y rounded-md border">
        {accounts.length === 0 ? (
          <div className="text-muted-foreground p-4 text-center text-sm">
            {t.emptyState}
          </div>
        ) : (
          accounts.map((account) => {
            const receipts = receiptsByAccount[account.id] ?? [];
            const isExpanded = expandedId === account.id;
            return (
              <div key={account.id} className="space-y-3 p-3">
                <div
                  // Stacked on phones: details first, then total and actions
                  className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1 break-words">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{account.bankName}</span>
                      <span className="text-muted-foreground text-sm">
                        {t.accountTypes[account.accountType]}
                        {account.accountLast4 && ` ****${account.accountLast4}`}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-xs",
                          account.active
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-gray-100 text-gray-600"
                        )}
                      >
                        {account.active ? t.active : t.inactive}
                      </span>
                    </div>
                    {account.breBKey && account.breBKeyType && (
                      <div className="text-sm">
                        {t.breBKey} ({t.breBKeyTypes[account.breBKeyType]}):{" "}
                        <span className="font-mono">{account.breBKey}</span>
                      </div>
                    )}
                    {account.holderName && (
                      <div className="text-muted-foreground text-sm">
                        {[
                          account.holderName,
                          formatDocId(
                            account.holderDocType,
                            account.holderDocNumber
                          ),
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <div className="sm:text-right">
                      <div className="font-semibold">
                        {formatCurrency(account.totalReceived)}
                      </div>
                      <div className="text-muted-foreground text-xs">
                        {t.totalReceived} · {account.contributionsCount}{" "}
                        {t.contributionsLabel}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleToggle(account)}
                        className="hover:bg-muted h-8 w-8 p-0"
                        title={account.active ? t.deactivate : t.activate}
                        aria-label={account.active ? t.deactivate : t.activate}
                      >
                        <Power className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditing(account)}
                        className="hover:bg-muted h-8 w-8 p-0"
                        title={translations.actions.edit}
                        aria-label={translations.actions.edit}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeleting(account)}
                        className="hover:bg-destructive/10 hover:text-destructive h-8 w-8 p-0"
                        title={translations.actions.delete}
                        aria-label={translations.actions.delete}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setExpandedId(isExpanded ? null : account.id)}
                  aria-expanded={isExpanded}
                  className="text-muted-foreground h-7 px-2 text-xs"
                >
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 transition-transform",
                      isExpanded && "rotate-180"
                    )}
                  />
                  {isExpanded ? t.hideReceipts : t.showReceipts} (
                  {receipts.length})
                </Button>
                {isExpanded && (
                  <AccountReceiptsList
                    accountId={account.id}
                    receipts={receipts}
                  />
                )}
              </div>
            );
          })
        )}
      </div>

      {editing && (
        <ReceivingAccountModal
          account={editing}
          onClose={() => setEditing(null)}
        />
      )}

      <ConfirmationModal
        isOpen={!!deleting}
        title={translations.confirmations.deleteTitle}
        message={t.deleteConfirm}
        onConfirm={handleDeleteConfirm}
        onClose={() => setDeleting(null)}
        variant="danger"
        isLoading={isDeleting}
      />
    </div>
  );
}
