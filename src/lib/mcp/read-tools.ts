import type { CallToolResult, McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { logger } from "@/lib/logger";
import { translations } from "@/lib/translations";
import {
  RECORD_KINDS,
  RecordKind,
  getFundBalances,
  getGeneralReport,
  getLotReport,
  getLotStatement,
  listMissingFiles,
  listPending,
  listPossibleDuplicates,
  listReceivingAccounts,
  searchLots,
} from "./queries";

const t = translations.mcp;

const annotations = { readOnlyHint: true, openWorldHint: false };

const text = (value: unknown): CallToolResult => ({
  content: [
    {
      type: "text",
      text: typeof value === "string" ? value : JSON.stringify(value),
    },
  ],
});

const failure = (message: string): CallToolResult => ({
  ...text(message),
  isError: true,
});

/** Runs a query; a failure reaches Claude as an error, never as empty data. */
async function run(
  tool: string,
  query: () => Promise<CallToolResult>
): Promise<CallToolResult> {
  try {
    return await query();
  } catch (error) {
    logger.error(
      "MCP query failed",
      error instanceof Error ? error : new Error(String(error)),
      { component: "mcpReadTools", tool }
    );
    return failure(t.queryError);
  }
}

const kindInput = z.enum(RECORD_KINDS).optional().describe(t.inputs.kind);
const limitInput = z
  .number()
  .int()
  .min(1)
  .max(100)
  .default(30)
  .describe(t.inputs.limit);
const lotNumberInput = z.string().trim().min(1).max(50);

const kindsOf = (kind?: RecordKind) => (kind ? [kind] : RECORD_KINDS);

/** Registers the tools that only read data. None of them changes anything. */
export function registerReadTools(server: McpServer): void {
  server.registerTool(
    "search_lots",
    {
      ...t.tools.searchLots,
      inputSchema: z.object({
        query: z.string().trim().min(1).max(100).describe(t.inputs.lotQuery),
      }),
      annotations,
    },
    ({ query }) =>
      run("search_lots", async () => text({ lots: await searchLots(query) }))
  );

  server.registerTool(
    "get_lot_statement",
    {
      ...t.tools.lotStatement,
      inputSchema: z.object({
        lotNumber: lotNumberInput.describe(t.inputs.lotNumber),
      }),
      annotations,
    },
    ({ lotNumber }) =>
      run("get_lot_statement", async () => {
        const statement = await getLotStatement(lotNumber);
        return statement ? text(statement) : failure(t.lotNotFound(lotNumber));
      })
  );

  server.registerTool(
    "get_fund_balances",
    { ...t.tools.fundBalances, annotations },
    () => run("get_fund_balances", async () => text(await getFundBalances()))
  );

  server.registerTool(
    "list_pending",
    {
      ...t.tools.pending,
      inputSchema: z.object({ kind: kindInput, limit: limitInput }),
      annotations,
    },
    ({ kind, limit }) =>
      run("list_pending", async () =>
        text(await listPending(kindsOf(kind), limit))
      )
  );

  server.registerTool(
    "list_missing_files",
    {
      ...t.tools.missingFiles,
      inputSchema: z.object({ kind: kindInput, limit: limitInput }),
      annotations,
    },
    ({ kind, limit }) =>
      run("list_missing_files", async () =>
        text(await listMissingFiles(kindsOf(kind), limit))
      )
  );

  server.registerTool(
    "list_possible_duplicates",
    {
      ...t.tools.possibleDuplicates,
      inputSchema: z.object({ limit: limitInput }),
      annotations,
    },
    ({ limit }) =>
      run("list_possible_duplicates", async () =>
        text(await listPossibleDuplicates(limit))
      )
  );

  server.registerTool(
    "list_receiving_accounts",
    { ...t.tools.receivingAccounts, annotations },
    () =>
      run("list_receiving_accounts", async () =>
        text({ accounts: await listReceivingAccounts() })
      )
  );

  server.registerTool(
    "whatsapp_report",
    {
      ...t.tools.whatsappReport,
      inputSchema: z.object({
        kind: z.enum(["general", "lot"]).describe(t.inputs.reportKind),
        lotNumber: lotNumberInput.optional().describe(t.inputs.reportLot),
        allYears: z.boolean().default(false).describe(t.inputs.allYears),
      }),
      annotations,
    },
    ({ kind, lotNumber, allYears }) =>
      run("whatsapp_report", async () => {
        if (kind === "general") return text(await getGeneralReport());
        if (!lotNumber) return failure(t.lotRequired);
        const report = await getLotReport(lotNumber, allYears);
        return report ? text(report) : failure(t.lotNotFound(lotNumber));
      })
  );
}
