"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useReceiptUpload } from "@/hooks/useReceiptUpload";
import { useModalSubmit } from "@/hooks/useModalSubmit";
import { Lot } from "@/types/lots.types";
import { Contribution, ContributionType } from "@/types/contributions.types";
import {
  createContributionAction,
  updateContributionAction,
  ContributionState,
} from "@/lib/actions/contribution-actions";
import { translations } from "@/lib/translations";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/Select";
import { FileUpload } from "@/components/ui/FileUpload";
import FormErrorSummary from "@/components/shared/FormErrorSummary";
import PayerFieldsSection from "@/components/shared/PayerFieldsSection";
import ReceiptDetailsSection from "@/components/shared/ReceiptDetailsSection";
import { Checkbox } from "@/components/ui/Checkbox";
import { isPayerPending } from "@/lib/third-party-receipt";
import { formatDateForStorage } from "@/lib/utils";

interface ContributionModalProps {
  contribution?: Contribution | null;
  onClose: () => void;
  onSuccess: (contribution: Contribution, isUpdate: boolean) => void;
  lots: Lot[];
  lotsLoading?: boolean;
  defaultLotId?: string;
}

export default function ContributionModal({
  onClose,
  contribution,
  onSuccess,
  lots,
  lotsLoading = false,
  defaultLotId,
}: ContributionModalProps) {
  const initialState: ContributionState = { message: null, errors: {} };
  const action = contribution
    ? updateContributionAction
    : createContributionAction;
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewFileName, setPreviewFileName] = useState<string | undefined>(
    contribution?.receiptFileName || undefined
  );
  const { uploadReceipt, isUploading } = useReceiptUpload();
  const isLocked = contribution?.approvalStatus === "approved";
  const [selectedLotId, setSelectedLotId] = useState<string>(
    contribution?.lotId?.toString() || defaultLotId || ""
  );
  const selectedLot = lots.find((lot) => lot.id === selectedLotId);
  // The receipt keeps its own payer snapshot; new contributions (and older
  // ones without receipt data) are prefilled from the lot's default payer.
  const payerDefaults = contribution?.payerDocNumber
    ? contribution
    : selectedLot;

  // Until the receipt has its number, the third party can be left for later
  const canLeavePayerPending = !contribution?.thirdPartyReceiptNumber;
  const [payerPending, setPayerPending] = useState(
    !!contribution && isPayerPending(contribution)
  );

  const { state, isSubmitting, handleSubmit } = useModalSubmit({
    action,
    initialState,
    prepare: async (formData) => {
      // Upload the new file OR preserve the existing receipt data
      if (selectedFile || (contribution && contribution.receiptFileId)) {
        const selectedLot = lots.find(
          (lot) => lot.id === formData.get("lotId")
        );
        const additionalData: Record<string, string> = {
          fundType: formData.get("type") as string,
        };

        if (selectedLot) {
          additionalData.lotNumber = selectedLot.lotNumber;
        }

        await uploadReceipt({
          type: "income",
          formData,
          selectedFile,
          existingRecord: contribution,
          additionalData,
        });
      }
    },
    onSaved: (formData, { warning }) => {
      const updatedContribution: Contribution = {
        id: contribution?.id || 0,
        lotId: formData.get("lotId") as string,
        type: formData.get("type") as ContributionType,
        amount: parseFloat(formData.get("amount") as string),
        date: formData.get("date") as string,
        description: formData.get("description") as string,
        receiptNumber: formData.get("receiptNumber") as string,
        approvalStatus: contribution?.approvalStatus || "pending",
      };
      onSuccess(updatedContribution, !!contribution);
      onClose();
      if (warning) alert(warning);
    },
  });
  const isLoading = isUploading || isSubmitting;

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {contribution
              ? translations.titles.editContribution
              : translations.titles.registerContribution}
          </DialogTitle>
        </DialogHeader>

        <form
          id="contribution-form"
          onSubmit={handleSubmit}
          className="space-y-4"
        >
          {contribution && (
            <input type="hidden" name="id" value={contribution.id} />
          )}

          {isLocked && (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              {translations.messages.approvedFieldsLockedInfo}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="lotId">{translations.labels.lot}</Label>
            <Select
              name="lotId"
              value={selectedLotId}
              onValueChange={setSelectedLotId}
              required
              disabled={lotsLoading || isLoading}
            >
              <SelectTrigger>
                <SelectValue
                  placeholder={
                    lotsLoading
                      ? translations.status.loading
                      : translations.placeholders.selectLot
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {lots.map((lot) => (
                  <SelectItem key={lot.id} value={lot.id}>
                    {lot.lotNumber} - {lot.owner}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {state.errors?.lotId && (
              <div className="text-destructive text-sm">
                {state.errors.lotId}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="type">{translations.messages.fundType}</Label>
            {isLocked ? (
              <>
                <input type="hidden" name="type" value={contribution!.type} />
                <div className="border-input bg-muted text-muted-foreground flex h-9 w-full items-center rounded-md border px-3 text-sm">
                  {translations.labels[contribution!.type]}
                </div>
              </>
            ) : (
              <Select
                name="type"
                defaultValue={contribution?.type || "maintenance"}
                required
                disabled={isLoading}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="maintenance">
                    {translations.labels.maintenance}
                  </SelectItem>
                  <SelectItem value="works">
                    {translations.labels.works}
                  </SelectItem>
                  <SelectItem value="others">
                    {translations.labels.others}
                  </SelectItem>
                </SelectContent>
              </Select>
            )}
            {state.errors?.type && (
              <div className="text-destructive text-sm">
                {state.errors.type}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="amount">{translations.labels.amount}</Label>
            <Input
              type="number"
              name="amount"
              id="amount"
              defaultValue={contribution?.amount || ""}
              required
              min="0"
              step="1"
              disabled={isLoading}
              readOnly={isLocked}
              className={isLocked ? "bg-muted" : undefined}
            />
            {state.errors?.amount && (
              <div className="text-destructive text-sm">
                {state.errors.amount}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="date">{translations.labels.date}</Label>
            <Input
              type="date"
              name="date"
              id="date"
              defaultValue={
                contribution?.date
                  ? formatDateForStorage(contribution.date)
                  : ""
              }
              required
              disabled={isLoading}
              readOnly={isLocked}
              className={isLocked ? "bg-muted" : undefined}
            />
            {state.errors?.date && (
              <div className="text-destructive text-sm">
                {state.errors.date}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">
              {translations.labels.description}
            </Label>
            <Input
              type="text"
              name="description"
              id="description"
              defaultValue={contribution?.description || ""}
              placeholder={translations.placeholders.optionalDescription}
              disabled={isLoading}
            />
            {state.errors?.description && (
              <div className="text-destructive text-sm">
                {state.errors.description}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="receiptNumber">
              {translations.labels.receiptNumber}
            </Label>
            <Input
              type="text"
              name="receiptNumber"
              id="receiptNumber"
              defaultValue={contribution?.receiptNumber || ""}
              placeholder={translations.placeholders.receiptNumber}
              disabled={isLoading}
            />
            {state.errors?.receiptNumber && (
              <div className="text-destructive text-sm">
                {state.errors.receiptNumber}
              </div>
            )}
          </div>

          <div className="border-t pt-4">
            <h3 className="text-base font-semibold">
              {translations.thirdPartyReceipt.sectionTitle}
            </h3>
            {contribution?.thirdPartyReceiptNumber && (
              <p className="text-muted-foreground text-sm">
                {translations.thirdPartyReceipt.receiptNumber}:{" "}
                <span className="font-medium">
                  {contribution.thirdPartyReceiptNumber}
                </span>
              </p>
            )}
          </div>

          {canLeavePayerPending && (
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="payerPending"
                  name="payerPending"
                  checked={payerPending}
                  onCheckedChange={(checked) =>
                    setPayerPending(checked === true)
                  }
                  disabled={isLoading}
                />
                <Label htmlFor="payerPending">
                  {translations.thirdPartyReceipt.payerPendingOption}
                </Label>
              </div>
              {payerPending && (
                <p className="text-muted-foreground text-xs">
                  {translations.thirdPartyReceipt.payerPendingHint}
                </p>
              )}
            </div>
          )}

          {!payerPending && (
            <PayerFieldsSection
              key={
                payerDefaults === contribution ? "contribution" : selectedLotId
              }
              defaults={payerDefaults}
              errors={state.errors}
              disabled={isLoading}
              required={!contribution || !!contribution.thirdPartyReceiptNumber}
              hint={translations.thirdPartyReceipt.payerSectionHint}
            />
          )}

          <ReceiptDetailsSection
            defaults={contribution}
            errors={state.errors}
            disabled={isLoading}
          />

          <FileUpload
            onFileSelect={setSelectedFile}
            value={selectedFile}
            disabled={isLoading}
            showPreview={true}
            previewFileName={previewFileName}
            onRemovePreview={() => setPreviewFileName(undefined)}
          />
        </form>
        <FormErrorSummary state={state} />
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isLoading}
          >
            {translations.actions.cancel}
          </Button>
          <Button type="submit" form="contribution-form" disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="animate-spin" />
                {translations.status.processing}
              </>
            ) : contribution ? (
              translations.actions.update
            ) : (
              translations.actions.save
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
