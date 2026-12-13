-- Third-party funds receipts (DIAN evidence). Additive only: no data is
-- dropped or rewritten, so it is safe to deploy on the production database.

-- Lot: default payer (third party) data
ALTER TABLE "lots" ADD COLUMN "payerDocType" TEXT;
ALTER TABLE "lots" ADD COLUMN "payerDocNumber" TEXT;
ALTER TABLE "lots" ADD COLUMN "payerName" TEXT;
ALTER TABLE "lots" ADD COLUMN "payerAddress" TEXT;
ALTER TABLE "lots" ADD COLUMN "payerMunicipality" TEXT;
ALTER TABLE "lots" ADD COLUMN "payerPhone" TEXT;
ALTER TABLE "lots" ADD COLUMN "payerEmail" TEXT;

-- Contribution: payer snapshot, bank deposit, destination and receipt
ALTER TABLE "contributions" ADD COLUMN "payerDocType" TEXT;
ALTER TABLE "contributions" ADD COLUMN "payerDocNumber" TEXT;
ALTER TABLE "contributions" ADD COLUMN "payerName" TEXT;
ALTER TABLE "contributions" ADD COLUMN "payerAddress" TEXT;
ALTER TABLE "contributions" ADD COLUMN "payerMunicipality" TEXT;
ALTER TABLE "contributions" ADD COLUMN "payerPhone" TEXT;
ALTER TABLE "contributions" ADD COLUMN "payerEmail" TEXT;
ALTER TABLE "contributions" ADD COLUMN "paymentMethod" TEXT;
ALTER TABLE "contributions" ADD COLUMN "paymentReference" TEXT;
ALTER TABLE "contributions" ADD COLUMN "receivingBank" TEXT;
ALTER TABLE "contributions" ADD COLUMN "accountLast4" TEXT;
ALTER TABLE "contributions" ADD COLUMN "workLocation" TEXT;
ALTER TABLE "contributions" ADD COLUMN "workDescription" TEXT;
ALTER TABLE "contributions" ADD COLUMN "thirdPartyReceiptNumber" TEXT;
ALTER TABLE "contributions" ADD COLUMN "thirdPartyReceiptStatus" TEXT;
ALTER TABLE "contributions" ADD COLUMN "signedReceiptFileId" TEXT;
ALTER TABLE "contributions" ADD COLUMN "signedReceiptFileUrl" TEXT;
ALTER TABLE "contributions" ADD COLUMN "signedReceiptFileName" TEXT;
ALTER TABLE "contributions" ADD COLUMN "signedReceiptAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "contributions_thirdPartyReceiptNumber_key" ON "contributions"("thirdPartyReceiptNumber");
CREATE INDEX "contributions_thirdPartyReceiptStatus_idx" ON "contributions"("thirdPartyReceiptStatus");

-- Yearly receipt counter
CREATE TABLE "receipt_sequences" (
    "year" INTEGER NOT NULL,
    "lastNumber" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "receipt_sequences_pkey" PRIMARY KEY ("year")
);
