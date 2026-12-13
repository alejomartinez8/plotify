"use client";

import { useActionState, useEffect } from "react";
import { translations } from "@/lib/translations";
import { ReceivingAccount } from "@/types/receiving-accounts.types";
import {
  ReceivingAccountState,
  updateReceivingAccountAction,
} from "@/lib/actions/receiving-account-actions";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import ReceivingAccountFields from "@/components/admin/ReceivingAccountFields";
import { useKeepFormValues } from "@/hooks/useKeepFormValues";

const t = translations.receivingAccounts;

interface ReceivingAccountModalProps {
  account: ReceivingAccount;
  onClose: () => void;
}

export default function ReceivingAccountModal({
  account,
  onClose,
}: ReceivingAccountModalProps) {
  const initialState: ReceivingAccountState = { message: null, errors: {} };
  const [state, formAction, isPending] = useActionState(
    updateReceivingAccountAction,
    initialState
  );

  const handleSubmit = useKeepFormValues(formAction);

  useEffect(() => {
    if (state.success) onClose();
  }, [state, onClose]);

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t.editTitle}</DialogTitle>
        </DialogHeader>

        <form
          id="receiving-account-edit-form"
          onSubmit={handleSubmit}
          className="space-y-4"
        >
          <input type="hidden" name="id" value={account.id} />
          {state.message && !state.success && (
            <div className="text-destructive text-sm">{state.message}</div>
          )}
          <ReceivingAccountFields
            idPrefix="edit-account"
            account={account}
            errors={state.errors}
            disabled={isPending}
          />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="active"
              defaultChecked={account.active}
              disabled={isPending}
            />
            {t.active}
          </label>
        </form>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isPending}
          >
            {translations.actions.cancel}
          </Button>
          <Button
            type="submit"
            form="receiving-account-edit-form"
            disabled={isPending}
          >
            {translations.actions.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
