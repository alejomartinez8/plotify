-- CreateTable
CREATE TABLE "mcp_audit_log" (
    "id" TEXT NOT NULL,
    "actorEmail" TEXT NOT NULL,
    "tool" TEXT NOT NULL,
    "recordType" TEXT NOT NULL,
    "recordId" INTEGER NOT NULL,
    "confirmationToken" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mcp_audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "mcp_audit_log_confirmationToken_key" ON "mcp_audit_log"("confirmationToken");

-- CreateIndex
CREATE INDEX "mcp_audit_log_recordType_recordId_idx" ON "mcp_audit_log"("recordType", "recordId");
