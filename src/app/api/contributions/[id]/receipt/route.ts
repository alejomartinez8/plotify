import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getContributionWithLot } from "@/lib/database/contributions";
import {
  buildThirdPartyReceiptPdf,
  toReceiptPdfData,
} from "@/lib/pdf/third-party-receipt-pdf";
import { translations } from "@/lib/translations";
import { logger } from "@/lib/logger";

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

    const pdf = await buildThirdPartyReceiptPdf(toReceiptPdfData(contribution));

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
