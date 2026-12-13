"use client";

import { translations } from "@/lib/translations";
import {
  ACCOUNT_TYPES,
  BRE_B_KEY_TYPES,
  ReceivingAccount,
} from "@/types/receiving-accounts.types";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/Select";
import { FieldError } from "@/components/shared/PayerFieldsSection";
import { DOC_TYPES } from "@/types/third-party-receipt.types";

const t = translations.receivingAccounts;
const docTypes = translations.thirdPartyReceipt.docTypes;

interface ReceivingAccountFieldsProps {
  idPrefix: string;
  account?: ReceivingAccount | null;
  errors?: Partial<Record<string, string[]>>;
  disabled?: boolean;
}

/** Inputs shared by the create form and the edit modal. */
export default function ReceivingAccountFields({
  idPrefix,
  account,
  errors,
  disabled = false,
}: ReceivingAccountFieldsProps) {
  return (
    <>
      <div className="flex-1 space-y-2">
        <Label htmlFor={`${idPrefix}-bankName`}>{t.bankName}</Label>
        <Input
          name="bankName"
          id={`${idPrefix}-bankName`}
          defaultValue={account?.bankName ?? ""}
          required
          maxLength={100}
          disabled={disabled}
        />
        <FieldError messages={errors?.bankName} />
      </div>
      <div className="space-y-2 sm:w-36">
        <Label htmlFor={`${idPrefix}-accountType`}>{t.accountType}</Label>
        <Select
          name="accountType"
          defaultValue={account?.accountType ?? "savings"}
          required
          disabled={disabled}
        >
          <SelectTrigger id={`${idPrefix}-accountType`} className="h-9 w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ACCOUNT_TYPES.map((type) => (
              <SelectItem key={type} value={type}>
                {t.accountTypes[type]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <FieldError messages={errors?.accountType} />
      </div>
      <div className="space-y-2 sm:w-36">
        <Label htmlFor={`${idPrefix}-accountLast4`}>{t.accountLast4}</Label>
        <Input
          name="accountLast4"
          id={`${idPrefix}-accountLast4`}
          defaultValue={account?.accountLast4 ?? ""}
          inputMode="numeric"
          pattern="\d{4}"
          maxLength={4}
          disabled={disabled}
        />
        <FieldError messages={errors?.accountLast4} />
      </div>
      <div className="space-y-2 sm:w-40">
        <Label htmlFor={`${idPrefix}-breBKeyType`}>{t.breBKeyType}</Label>
        <Select
          name="breBKeyType"
          defaultValue={account?.breBKeyType ?? "none"}
          disabled={disabled}
        >
          <SelectTrigger id={`${idPrefix}-breBKeyType`} className="h-9 w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">{t.noBreBKey}</SelectItem>
            {BRE_B_KEY_TYPES.map((type) => (
              <SelectItem key={type} value={type}>
                {t.breBKeyTypes[type]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <FieldError messages={errors?.breBKeyType} />
      </div>
      <div className="flex-1 space-y-2">
        <Label htmlFor={`${idPrefix}-breBKey`}>{t.breBKey}</Label>
        <Input
          name="breBKey"
          id={`${idPrefix}-breBKey`}
          defaultValue={account?.breBKey ?? ""}
          maxLength={100}
          placeholder={t.breBKeyPlaceholder}
          disabled={disabled}
        />
        <FieldError messages={errors?.breBKey} />
      </div>
      <div className="flex-1 space-y-2">
        <Label htmlFor={`${idPrefix}-holderName`}>{t.holderName}</Label>
        <Input
          name="holderName"
          id={`${idPrefix}-holderName`}
          defaultValue={account?.holderName ?? ""}
          required
          maxLength={200}
          disabled={disabled}
        />
        <FieldError messages={errors?.holderName} />
      </div>
      <div className="space-y-2 sm:w-32">
        <Label htmlFor={`${idPrefix}-holderDocType`}>{t.holderDocType}</Label>
        <Select
          name="holderDocType"
          defaultValue={account?.holderDocType ?? "CC"}
          required
          disabled={disabled}
        >
          <SelectTrigger
            id={`${idPrefix}-holderDocType`}
            className="h-9 w-full"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DOC_TYPES.map((type) => (
              <SelectItem key={type} value={type}>
                {docTypes[type]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <FieldError messages={errors?.holderDocType} />
      </div>
      <div className="space-y-2 sm:w-40">
        <Label htmlFor={`${idPrefix}-holderDocNumber`}>
          {t.holderDocNumber}
        </Label>
        <Input
          name="holderDocNumber"
          id={`${idPrefix}-holderDocNumber`}
          defaultValue={account?.holderDocNumber ?? ""}
          required
          maxLength={20}
          disabled={disabled}
        />
        <FieldError messages={errors?.holderDocNumber} />
      </div>
    </>
  );
}
