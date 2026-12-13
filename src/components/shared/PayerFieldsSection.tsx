"use client";

import { translations } from "@/lib/translations";
import { DOC_TYPES, PayerFields } from "@/types/third-party-receipt.types";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/Select";

const t = translations.thirdPartyReceipt;

interface PayerFieldsSectionProps {
  defaults?: Partial<PayerFields> | null;
  errors?: Partial<Record<string, string[]>>;
  disabled?: boolean;
  required?: boolean;
  hint?: string;
}

function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null;
  return <div className="text-destructive text-sm">{messages[0]}</div>;
}

/**
 * Third-party (payer) identification and contact fields, shared by the lot
 * form (default payer) and the contribution form (receipt snapshot).
 */
export default function PayerFieldsSection({
  defaults,
  errors,
  disabled = false,
  required = false,
  hint,
}: PayerFieldsSectionProps) {
  return (
    <fieldset className="space-y-4 border-t pt-4">
      <legend className="text-sm font-semibold">{t.payerSection}</legend>
      {hint && <p className="text-muted-foreground text-xs">{hint}</p>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="payerDocType">{t.docType}</Label>
          <Select
            name="payerDocType"
            defaultValue={defaults?.payerDocType || undefined}
            required={required}
            disabled={disabled}
          >
            <SelectTrigger id="payerDocType" className="w-full">
              <SelectValue placeholder={t.docType} />
            </SelectTrigger>
            <SelectContent>
              {DOC_TYPES.map((docType) => (
                <SelectItem key={docType} value={docType}>
                  {t.docTypes[docType]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FieldError messages={errors?.payerDocType} />
        </div>
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor="payerDocNumber">{t.docNumber}</Label>
          <Input
            name="payerDocNumber"
            id="payerDocNumber"
            defaultValue={defaults?.payerDocNumber || ""}
            required={required}
            disabled={disabled}
            maxLength={20}
          />
          <FieldError messages={errors?.payerDocNumber} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="payerName">{t.payerName}</Label>
        <Input
          name="payerName"
          id="payerName"
          defaultValue={defaults?.payerName || ""}
          required={required}
          disabled={disabled}
          maxLength={200}
        />
        <FieldError messages={errors?.payerName} />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="payerAddress">{t.address}</Label>
          <Input
            name="payerAddress"
            id="payerAddress"
            defaultValue={defaults?.payerAddress || ""}
            required={required}
            disabled={disabled}
            maxLength={200}
          />
          <FieldError messages={errors?.payerAddress} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="payerMunicipality">{t.municipality}</Label>
          <Input
            name="payerMunicipality"
            id="payerMunicipality"
            defaultValue={defaults?.payerMunicipality || ""}
            required={required}
            disabled={disabled}
            maxLength={100}
          />
          <FieldError messages={errors?.payerMunicipality} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="payerPhone">{t.phone}</Label>
          <Input
            name="payerPhone"
            id="payerPhone"
            defaultValue={defaults?.payerPhone || ""}
            disabled={disabled}
            inputMode="tel"
            maxLength={20}
          />
          <FieldError messages={errors?.payerPhone} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="payerEmail">{t.email}</Label>
          <Input
            type="email"
            name="payerEmail"
            id="payerEmail"
            defaultValue={defaults?.payerEmail || ""}
            disabled={disabled}
            maxLength={200}
          />
          <FieldError messages={errors?.payerEmail} />
        </div>
      </div>
    </fieldset>
  );
}

export { FieldError };
