import {
  getContributionWithLot,
  markReceiptSent,
} from "@/lib/database/contributions";
import {
  buildThirdPartyReceiptPdf,
  toReceiptPdfData,
} from "@/lib/pdf/third-party-receipt-pdf";
import { isEmailConfigured, sendEmail } from "@/lib/services/email-service";
import { shouldMarkAsSent } from "@/lib/third-party-receipt";
import { formatCurrency, formatDateForDisplay } from "@/lib/utils";
import { translations } from "@/lib/translations";
import { logger } from "@/lib/logger";

const t = translations.thirdPartyReceipt.receiptEmail;

export type ReceiptEmailResult = "sent" | "skipped" | "failed";

function logFailure(message: string, error: unknown, contributionId: number) {
  logger.error(
    message,
    error instanceof Error ? error : new Error(String(error)),
    { component: "emailReceipt", contributionId }
  );
}

/**
 * Emails the receipt PDF to the payer and marks it as sent. Skipped when
 * email is not configured, the payer has no email, or the receipt has no
 * number or was already sent. Never throws: the contribution is already
 * saved, so callers only report the failure.
 */
export async function emailReceipt(
  contributionId: number
): Promise<ReceiptEmailResult> {
  if (!isEmailConfigured()) return "skipped";

  try {
    const contribution = await getContributionWithLot(contributionId);
    if (
      !contribution?.thirdPartyReceiptNumber ||
      !contribution.payerEmail ||
      !shouldMarkAsSent(contribution.thirdPartyReceiptStatus)
    ) {
      return "skipped";
    }

    const receiptNumber = contribution.thirdPartyReceiptNumber;
    const { lotNumber } = contribution.lot;
    const pdf = await buildThirdPartyReceiptPdf(toReceiptPdfData(contribution));
    await sendEmail({
      to: contribution.payerEmail,
      fromName: t.senderName,
      subject: t.subject(receiptNumber, lotNumber),
      text: t.body({
        payerName: contribution.payerName ?? "",
        receiptNumber,
        lotNumber,
        amount: formatCurrency(contribution.amount),
        date: formatDateForDisplay(contribution.date),
      }),
      attachments: [
        {
          filename: `${receiptNumber}.pdf`,
          content: Buffer.from(pdf),
          contentType: "application/pdf",
        },
      ],
    });
  } catch (error) {
    logFailure("Failed to email receipt", error, contributionId);
    return "failed";
  }

  try {
    await markReceiptSent(contributionId);
  } catch (error) {
    // The payer already has it: reporting a failure would invite a resend
    logFailure("Receipt emailed but not marked as sent", error, contributionId);
  }
  return "sent";
}
