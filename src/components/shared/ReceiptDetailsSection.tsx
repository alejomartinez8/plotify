"use client";

import { useState } from "react";
import { translations } from "@/lib/translations";
import { RECEIPT_WORK_DEFAULTS } from "@/lib/constants";
import {
  PAYMENT_METHODS,
  type PaymentMethod,
} from "@/types/third-party-receipt.types";
import { Contribution } from "@/types/contributions.types";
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
          {isTransfer && (
            <>
              <div className="space-y-2">
                <Label htmlFor="receivingBank">{t.receivingBank}</Label>
                <Input
                  name="receivingBank"
                  id="receivingBank"
                  defaultValue={defaults?.receivingBank || ""}
                  required
                  disabled={disabled}
                  maxLength={100}
                />
                <FieldError messages={errors?.receivingBank} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="accountLast4">{t.accountLast4}</Label>
                <Input
                  name="accountLast4"
                  id="accountLast4"
                  defaultValue={defaults?.accountLast4 || ""}
                  required
                  disabled={disabled}
                  inputMode="numeric"
                  pattern="\d{4}"
                  maxLength={4}
                />
                <FieldError messages={errors?.accountLast4} />
              </div>
            </>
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
