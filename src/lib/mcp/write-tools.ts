import type { CallToolResult, McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { logger } from "@/lib/logger";
import { translations } from "@/lib/translations";
import {
  DOC_TYPES,
  PAYMENT_METHODS,
  TRANSFER_CHANNELS,
} from "@/types/third-party-receipt.types";
import {
  ATTACHABLE_KINDS,
  attachReceiptFile,
  setReceiptNumber,
} from "./attachments";
import {
  prepareContribution,
  prepareExpense,
  registerContribution,
  registerExpense,
} from "./registrations";
import { prepareLotPayer, updateLotPayer } from "./lot-payer";
import { failure, text } from "./tool-result";

const t = translations.mcp;

const prepareAnnotations = { readOnlyHint: true, openWorldHint: false };
const createAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

const optionalText = (max: number, description: string) =>
  z.string().trim().max(max).optional().describe(description);

// Fields are optional here so a missing one comes back as a clear message
// that Claude can turn into a question, instead of a protocol error.
const recordFields = {
  type: z
    .enum(["maintenance", "works", "others"])
    .optional()
    .describe(t.inputs.fund),
  amount: z
    .number()
    .int()
    .positive()
    .max(2_000_000_000)
    .optional()
    .describe(t.inputs.amount),
  date: optionalText(10, t.inputs.date),
};

const payerFields = (description: string) => ({
  payerDocType: z.enum(DOC_TYPES).optional().describe(description),
  payerDocNumber: optionalText(20, description),
  payerName: optionalText(200, description),
  payerAddress: optionalText(200, description),
  payerMunicipality: optionalText(100, description),
  payerPhone: optionalText(30, description),
  payerEmail: optionalText(200, description),
});

const contributionFields = {
  lotNumber: optionalText(50, t.inputs.lotNumber),
  ...recordFields,
  description: optionalText(500, t.inputs.description),
  paymentMethod: z
    .enum(PAYMENT_METHODS)
    .optional()
    .describe(t.inputs.paymentMethod),
  transferChannel: z
    .enum(TRANSFER_CHANNELS)
    .optional()
    .describe(t.inputs.transferChannel),
  paymentReference: optionalText(100, t.inputs.paymentReference),
  receivingAccountId: optionalText(50, t.inputs.receivingAccountId),
  payerPending: z.boolean().optional().describe(t.inputs.payerPending),
  ...payerFields(t.inputs.payer),
};

const expenseFields = {
  ...recordFields,
  description: optionalText(500, t.inputs.expenseDescription),
  category: optionalText(100, t.inputs.category),
  receiptNumber: optionalText(100, t.inputs.expenseReceiptNumber),
};

const recordRef = {
  kind: z.enum(ATTACHABLE_KINDS).describe(t.inputs.attachKind),
  recordId: z.number().int().positive().describe(t.inputs.attachRecordId),
};

const confirmationFields = {
  confirmationToken: z.string().max(200).describe(t.inputs.confirmationToken),
  allowDuplicate: z.boolean().default(false).describe(t.inputs.allowDuplicate),
};

const lotPayerFields = {
  lotNumber: optionalText(50, t.inputs.lotNumber),
  ...payerFields(t.inputs.lotPayer),
};

/**
 * Logs only the error's name and code: a database message can carry the
 * payer's personal data.
 */
async function run(
  tool: string,
  message: string,
  action: () => Promise<CallToolResult>
): Promise<CallToolResult> {
  try {
    return await action();
  } catch (error) {
    const { name, code } = error as { name?: string; code?: string };
    logger.error("MCP registration failed", undefined, {
      component: "mcpWriteTools",
      tool,
      errorName: name,
      errorCode: code,
    });
    return failure(message);
  }
}

function registrationResult(
  result: Awaited<ReturnType<typeof registerContribution>>
): CallToolResult {
  switch (result.status) {
    case "registered":
      return text({ ...result, nextStep: t.registeredNextStep });
    case "duplicate":
      return failure({ ...result, message: t.duplicateFound });
    case "not_confirmed":
      return failure({ ...result, message: t.notConfirmed });
    case "invalid":
      return failure(result);
  }
}

/**
 * Registers the tools that create records, always as pending, the one that
 * links their receipt file, the one that fills in its number, and the ones that edit the third party of a lot.
 */
export function registerWriteTools(
  server: McpServer,
  actorEmail: string
): void {
  server.registerTool(
    "prepare_contribution",
    {
      ...t.tools.prepareContribution,
      inputSchema: z.object(contributionFields),
      annotations: prepareAnnotations,
    },
    (input) =>
      run("prepare_contribution", t.queryError, async () =>
        text(await prepareContribution(actorEmail, input))
      )
  );

  server.registerTool(
    "create_contribution",
    {
      ...t.tools.createContribution,
      inputSchema: z.object({ ...contributionFields, ...confirmationFields }),
      annotations: createAnnotations,
    },
    ({ confirmationToken, allowDuplicate, ...input }) =>
      run("create_contribution", t.registrationError, async () =>
        registrationResult(
          await registerContribution(actorEmail, input, {
            confirmationToken,
            allowDuplicate,
          })
        )
      )
  );

  server.registerTool(
    "prepare_expense",
    {
      ...t.tools.prepareExpense,
      inputSchema: z.object(expenseFields),
      annotations: prepareAnnotations,
    },
    (input) =>
      run("prepare_expense", t.queryError, async () =>
        text(await prepareExpense(actorEmail, input))
      )
  );

  server.registerTool(
    "create_expense",
    {
      ...t.tools.createExpense,
      inputSchema: z.object({ ...expenseFields, ...confirmationFields }),
      annotations: createAnnotations,
    },
    ({ confirmationToken, allowDuplicate, ...input }) =>
      run("create_expense", t.registrationError, async () =>
        registrationResult(
          await registerExpense(actorEmail, input, {
            confirmationToken,
            allowDuplicate,
          })
        )
      )
  );

  server.registerTool(
    "attach_receipt_file",
    {
      ...t.tools.attachReceiptFile,
      inputSchema: z.object({
        ...recordRef,
        driveFileId: z
          .string()
          .regex(/^[\w-]{10,100}$/)
          .describe(t.inputs.driveFileId),
        fileName: z
          .string()
          .trim()
          .min(1)
          .max(200)
          .describe(t.inputs.driveFileName),
      }),
      annotations: createAnnotations,
    },
    (input) =>
      run("attach_receipt_file", t.attachError, async () => {
        const result = await attachReceiptFile(actorEmail, input);
        switch (result.status) {
          case "attached":
            return text(result);
          case "has_file":
            return failure({ ...result, message: t.alreadyHasFile });
          case "not_found":
            return failure({ ...result, message: t.recordNotFound });
        }
      })
  );

  server.registerTool(
    "set_receipt_number",
    {
      ...t.tools.setReceiptNumber,
      inputSchema: z.object({
        ...recordRef,
        receiptNumber: z
          .string()
          .trim()
          .min(1)
          .max(100)
          .describe(t.inputs.receiptNumber),
      }),
      annotations: createAnnotations,
    },
    (input) =>
      run("set_receipt_number", t.receiptNumberError, async () => {
        const result = await setReceiptNumber(actorEmail, input);
        switch (result.status) {
          case "saved":
            return text(result);
          case "has_number":
            return failure({ ...result, message: t.alreadyHasNumber });
          case "not_found":
            return failure({ ...result, message: t.recordNotFound });
        }
      })
  );

  server.registerTool(
    "prepare_lot_payer",
    {
      ...t.tools.prepareLotPayer,
      inputSchema: z.object(lotPayerFields),
      annotations: prepareAnnotations,
    },
    (input) =>
      run("prepare_lot_payer", t.queryError, async () =>
        text(await prepareLotPayer(actorEmail, input))
      )
  );

  server.registerTool(
    "update_lot_payer",
    {
      ...t.tools.updateLotPayer,
      inputSchema: z.object({
        ...lotPayerFields,
        confirmationToken: confirmationFields.confirmationToken,
      }),
      // It replaces the values the lot had
      annotations: { ...createAnnotations, destructiveHint: true },
    },
    ({ confirmationToken, ...input }) =>
      run("update_lot_payer", t.lotPayerError, async () => {
        const result = await updateLotPayer(
          actorEmail,
          input,
          confirmationToken
        );
        switch (result.status) {
          case "updated":
            return text(result);
          case "not_confirmed":
            return failure({ ...result, message: t.notConfirmed });
          case "invalid":
            return failure(result);
        }
      })
  );
}
