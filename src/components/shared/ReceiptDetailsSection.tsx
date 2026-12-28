"use client";

import { useEffect, useState } from "react";
import { translations } from "@/lib/translations";
import { RECEIPT_WORK_DEFAULTS } from "@/lib/constants";
import {
  PAYMENT_METHODS,
  TRANSFER_CHANNELS,
  type PaymentMethod,
  type TransferChannel,
} from "@/types/third-party-receipt.types";
import {
  accountTransferChannels,
  formatDocId,
} from "@/lib/third-party-receipt";
import { Contribution } from "@/types/contributions.types";
import { ReceivingAccount } from "@/types/receiving-accounts.types";
import { getReceivingAccountsAction } from "@/lib/actions/receiving-account-actions";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Textarea } from "@/components/ui/Textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/Select";
import { FieldError } from "@/components/shared/PayerFieldsSection";

const t = translations.thirdPartyReceipt;
const accountTypes = translations.receivingAccounts.accountTypes;

function formatAccountLabel(
  account: ReceivingAccount,
  isTransfer: boolean
): string {
  // For cash only the holder matters (the money never enters the account)
  const parts = isTransfer
    ? [account.bankName, accountTypes[account.accountType]]
    : [
        account.holderName ?? "",
        formatDocId(account.holderDocType, account.holderDocNumber),
      ];
  if (isTransfer) {
    if (account.accountLast4) parts.push(`****${account.accountLast4}`);
    if (account.breBKey) parts.push(account.breBKey);
  }
  const label = parts.filter(Boolean).join(" · ");
  return account.active
    ? label
    : `${label} (${translations.receivingAccounts.inactive})`;
}

interface ReceiptDetailsSectionProps {
  defaults?: Contribution | null;
  errors?: Partial<Record<string, string[]>>;
  disabled?: boolean;
}

/** Payment method and authorized destination of a third-party contribution. */
export default function ReceiptDetailsSection({
  defaults,
  errors,
  disabled = false,
}: ReceiptDetailsSectionProps) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    defaults?.paymentMethod === "cash" ? "cash" : "transfer"
  );
  const isTransfer = paymentMethod === "transfer";
  const [transferChannel, setTransferChannel] = useState<TransferChannel>(
    defaults?.transferChannel === "bre_b" ? "bre_b" : "bank_transfer"
  );
  const [accounts, setAccounts] = useState<ReceivingAccount[] | null>(null);
  const [accountId, setAccountId] = useState(
    defaults?.receivingAccountId ?? ""
  );

  useEffect(() => {
    let cancelled = false;
    getReceivingAccountsAction().then((result) => {
      if (!cancelled) setAccounts(result);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Active accounts, plus the one already used even if it was deactivated
  const accountOptions = (accounts ?? []).filter(
    (account) => account.active || account.id === defaults?.receivingAccountId
  );
  // With a single option there is nothing to choose
  const selectedAccountId =
    accountId || (accountOptions.length === 1 ? accountOptions[0].id : "");
  const selectedAccount = accountOptions.find(
    (account) => account.id === selectedAccountId
  );
  const channels = selectedAccount
    ? accountTransferChannels(selectedAccount)
    : [];
  // An issued receipt keeps its channel: if the account no longer has it,
  // show the field instead of silently changing the receipt
  const savedChannelRemoved =
    !!selectedAccount &&
    selectedAccountId === defaults?.receivingAccountId &&
    !!defaults.transferChannel &&
    !channels.includes(transferChannel);
  // With a single channel the server takes it from the account
  const asksChannel =
    isTransfer && (channels.length > 1 || savedChannelRemoved);

  return (
    <>
      <fieldset className="space-y-4 border-t pt-4">
        <legend className="text-sm font-semibold">{t.bankSection}</legend>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="paymentMethod">{t.paymentMethod}</Label>
            <Select
              name="paymentMethod"
              value={paymentMethod}
              onValueChange={(value) =>
                setPaymentMethod(value as PaymentMethod)
              }
              required
              disabled={disabled}
            >
              <SelectTrigger id="paymentMethod" className="w-full">
                <SelectValue placeholder={t.paymentMethod} />
              </SelectTrigger>
              <SelectContent>
                {PAYMENT_METHODS.map((method) => (
                  <SelectItem key={method} value={method}>
                    {t.paymentMethods[method]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldError messages={errors?.paymentMethod} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="paymentReference">{t.paymentReference}</Label>
            <Input
              name="paymentReference"
              id="paymentReference"
              defaultValue={defaults?.paymentReference || ""}
              disabled={disabled}
              maxLength={100}
            />
            <FieldError messages={errors?.paymentReference} />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="receivingAccountId">
              {isTransfer ? t.receivingAccount : t.cashReceiver}
            </Label>
            <Select
              name="receivingAccountId"
              value={selectedAccountId}
              onValueChange={setAccountId}
              required
              disabled={disabled}
            >
              <SelectTrigger id="receivingAccountId" className="w-full">
                <SelectValue placeholder={t.selectReceivingAccount} />
              </SelectTrigger>
              <SelectContent>
                {accountOptions.map((account) => (
                  <SelectItem key={account.id} value={account.id}>
                    {formatAccountLabel(account, isTransfer)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {accounts && accountOptions.length === 0 && (
              <p className="text-muted-foreground text-sm">
                {t.noActiveAccounts}
              </p>
            )}
            <FieldError messages={errors?.receivingAccountId} />
          </div>
          {asksChannel && (
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="transferChannel">{t.transferChannel}</Label>
              <Select
                name="transferChannel"
                value={transferChannel}
                onValueChange={(value) =>
                  setTransferChannel(value as TransferChannel)
                }
                required
                disabled={disabled}
              >
                <SelectTrigger id="transferChannel" className="w-full">
                  <SelectValue placeholder={t.transferChannel} />
                </SelectTrigger>
                <SelectContent>
                  {TRANSFER_CHANNELS.map((channel) => (
                    <SelectItem key={channel} value={channel}>
                      {t.transferChannels[channel]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError messages={errors?.transferChannel} />
            </div>
          )}
        </div>
      </fieldset>

      <fieldset className="space-y-4 border-t pt-4">
        <legend className="text-sm font-semibold">
          {t.destinationSection}
        </legend>
        <div className="space-y-2">
          <Label htmlFor="workLocation">{t.workLocation}</Label>
          <Input
            name="workLocation"
            id="workLocation"
            defaultValue={
              defaults?.workLocation || RECEIPT_WORK_DEFAULTS.workLocation
            }
            disabled={disabled}
            maxLength={200}
          />
          <FieldError messages={errors?.workLocation} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="workDescription">{t.workDescription}</Label>
          <Textarea
            name="workDescription"
            id="workDescription"
            defaultValue={
              defaults?.workDescription || RECEIPT_WORK_DEFAULTS.workDescription
            }
            disabled={disabled}
            maxLength={300}
            rows={3}
          />
          <FieldError messages={errors?.workDescription} />
        </div>
      </fieldset>
    </>
  );
}
