-- Receiving bank accounts for third-party contributions (additive)
-- AlterTable
ALTER TABLE "contributions" ADD COLUMN     "receivingAccountId" TEXT;

-- CreateTable
CREATE TABLE "receiving_accounts" (
    "id" TEXT NOT NULL,
    "bankName" TEXT NOT NULL,
    "accountType" TEXT NOT NULL,
    "accountLast4" TEXT NOT NULL,
    "holderName" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "receiving_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "contributions_receivingAccountId_idx" ON "contributions"("receivingAccountId");

-- AddForeignKey
ALTER TABLE "contributions" ADD CONSTRAINT "contributions_receivingAccountId_fkey" FOREIGN KEY ("receivingAccountId") REFERENCES "receiving_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Backfill: one account per bank + last 4 digits already used on receipts
INSERT INTO "receiving_accounts" ("id", "bankName", "accountType", "accountLast4", "updatedAt")
SELECT md5(random()::text || "receivingBank" || "accountLast4"), "receivingBank", 'savings', "accountLast4", CURRENT_TIMESTAMP
FROM (
  SELECT DISTINCT "receivingBank", "accountLast4"
  FROM "contributions"
  WHERE "receivingBank" IS NOT NULL AND "accountLast4" IS NOT NULL
) AS used;

UPDATE "contributions" AS c
SET "receivingAccountId" = a."id"
FROM "receiving_accounts" AS a
WHERE c."receivingBank" = a."bankName" AND c."accountLast4" = a."accountLast4";
