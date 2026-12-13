import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getContributionWithLot } from "@/lib/database/contributions";
import { buildThirdPartyReceiptPdf } from "@/lib/pdf/third-party-receipt-pdf";
import { formatDateForStorage } from "@/lib/utils";
import { translations } from "@/lib/translations";
import { logger } from "@/lib/logger";
import { RECEIPT_WORK_DEFAULTS } from "@/lib/constants";

/** GET: the third-party funds receipt PDF of a contribution (admin only). */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
  } catch {
    return NextResponse.json(
      { error: translations.errors.access.noPermission },
      { status: 403 }
    );
  }

  const { id } = await params;
  const contributionId = Number(id);
  if (!Number.isInteger(contributionId) || contributionId <= 0) {
    return NextResponse.json(
      { error: translations.thirdPartyReceipt.errors.receiptNotFound },
      { status: 400 }
    );
  }

  try {
    const contribution = await getContributionWithLot(contributionId);
    if (!contribution?.thirdPartyReceiptNumber) {
      return NextResponse.json(
        { error: translations.thirdPartyReceipt.errors.receiptNotFound },
        { status: 404 }
      );
    }

    const pdf = await buildThirdPartyReceiptPdf({
      receiptNumber: contribution.thirdPartyReceiptNumber,
      receptionDate: formatDateForStorage(contribution.date),
      lotNumber: contribution.lot.lotNumber,
      amount: contribution.amount,
      payerDocType: contribution.payerDocType ?? null,
      payerDocNumber: contribution.payerDocNumber ?? null,
      payerName: contribution.payerName ?? null,
      payerAddress: contribution.payerAddress ?? null,
      payerMunicipality: contribution.payerMunicipality ?? null,
      payerPhone: contribution.payerPhone ?? null,
      payerEmail: contribution.payerEmail ?? null,
      paymentMethod: contribution.paymentMethod ?? null,
      paymentReference: contribution.paymentReference ?? null,
      transferChannel: contribution.transferChannel ?? null,
      receivingBank: contribution.receivingBank ?? null,
      accountLast4: contribution.accountLast4 ?? null,
      receivingBreBKey: contribution.receivingBreBKey ?? null,
      receivingHolderName: contribution.receivingHolderName ?? null,
      receivingHolderDocType: contribution.receivingHolderDocType ?? null,
      receivingHolderDocNumber: contribution.receivingHolderDocNumber ?? null,
      workLocation:
        contribution.workLocation || RECEIPT_WORK_DEFAULTS.workLocation,
      workDescription:
        contribution.workDescription || RECEIPT_WORK_DEFAULTS.workDescription,
    });

    return new NextResponse(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${contribution.thirdPartyReceiptNumber}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    logger.error(
      "Failed to build third-party receipt PDF",
      error instanceof Error ? error : new Error(String(error)),
      { component: "GET /api/contributions/[id]/receipt", contributionId }
    );
    return NextResponse.json(
      { error: translations.thirdPartyReceipt.errors.shareFailed },
      { status: 500 }
    );
  }
}
