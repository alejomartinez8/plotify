-- Holder identification on receiving accounts
ALTER TABLE "receiving_accounts" ADD COLUMN "holderDocType" TEXT;
ALTER TABLE "receiving_accounts" ADD COLUMN "holderDocNumber" TEXT;

-- Transfer channel and receiver snapshot on contributions
ALTER TABLE "contributions" ADD COLUMN "transferChannel" TEXT;
ALTER TABLE "contributions" ADD COLUMN "receivingHolderName" TEXT;
ALTER TABLE "contributions" ADD COLUMN "receivingHolderDocType" TEXT;
ALTER TABLE "contributions" ADD COLUMN "receivingHolderDocNumber" TEXT;

-- Existing accounts and receipts belong to the current administrator,
-- whose name and ID were fixed in the receipt until now
UPDATE "receiving_accounts"
SET "holderName" = 'SERGIO ALEJANDRO QUINTERO TOBON'
WHERE "holderName" IS NULL OR "holderName" = '';

UPDATE "receiving_accounts"
SET "holderDocType" = 'CC', "holderDocNumber" = '8060571'
WHERE "holderDocNumber" IS NULL;

UPDATE "contributions"
SET "receivingHolderName" = 'SERGIO ALEJANDRO QUINTERO TOBON',
    "receivingHolderDocType" = 'CC',
    "receivingHolderDocNumber" = '8060571'
WHERE "paymentMethod" IS NOT NULL AND "receivingHolderName" IS NULL;
