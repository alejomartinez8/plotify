-- Receiving accounts can be identified by a Bre-B key instead of (or as well as) the account digits
ALTER TABLE "receiving_accounts" ALTER COLUMN "accountLast4" DROP NOT NULL;
ALTER TABLE "receiving_accounts" ADD COLUMN "breBKeyType" TEXT;
ALTER TABLE "receiving_accounts" ADD COLUMN "breBKey" TEXT;

-- Snapshot of the Bre-B key on each contribution, so issued receipts never change
ALTER TABLE "contributions" ADD COLUMN "receivingBreBKey" TEXT;
