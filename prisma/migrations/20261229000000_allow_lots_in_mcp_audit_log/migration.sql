-- AlterTable
ALTER TABLE "mcp_audit_log" ADD COLUMN     "lotId" TEXT,
ALTER COLUMN "recordId" DROP NOT NULL;
