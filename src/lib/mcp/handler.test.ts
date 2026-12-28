import { describe, it, expect, vi, beforeEach } from "vitest";

const mockGetRoleForEmail = vi.fn();
vi.mock("@/lib/auth", () => ({
  getRoleForEmail: (...args: unknown[]) => mockGetRoleForEmail(...args),
}));
vi.mock("@/lib/prisma", () => ({
  default: { mcpUser: { findUnique: vi.fn() } },
}));

import prisma from "@/lib/prisma";
import { handleMcpRequest } from "./handler";

const mockedFindUnique = vi.mocked(prisma.mcpUser.findUnique);

const BOTH_SCOPES = "openid plotify:read plotify:manage";

const READ_ONLY_TOOLS = [
  "get_fund_balances",
  "get_lot_statement",
  "list_missing_files",
  "list_pending",
  "list_possible_duplicates",
  "search_lots",
  "whatsapp_report",
  "whoami",
];

const REGISTRATION_TOOLS = [
  "attach_receipt_file",
  "create_contribution",
  "create_expense",
  "list_receiving_accounts",
  "prepare_contribution",
  "prepare_expense",
  "prepare_lot_payer",
  "set_receipt_number",
  "update_lot_payer",
];

function send(
  method: string,
  params: object,
  claims: { sub?: string; scope?: unknown }
) {
  return handleMcpRequest(
    new Request("http://localhost:3000/api/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    }),
    claims
  );
}

const whoami = (claims: { sub?: string; scope?: unknown }) =>
  send("tools/call", { name: "whoami", arguments: {} }, claims);

async function toolNames(scope: string): Promise<string[]> {
  const response = await send("tools/list", {}, { sub: "user-1", scope });
  const body = await response.text();
  const data = JSON.parse(body.match(/^data: (.*)$/m)?.[1] ?? body);
  return data.result.tools.map((tool: { name: string }) => tool.name).sort();
}

describe("handleMcpRequest", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedFindUnique.mockResolvedValue({
      email: "person@example.com",
    } as never);
  });

  it.each(["admin", "treasurer"])("runs whoami as %s", async (role) => {
    mockGetRoleForEmail.mockResolvedValue(role);
    const response = await whoami({ sub: "user-1", scope: BOTH_SCOPES });
    expect(response.status).toBe(200);
    const body = await response.text();
    expect(body).toContain("person@example.com");
    expect(body).toContain(role);
    expect(mockGetRoleForEmail).toHaveBeenCalledWith("person@example.com");
  });

  it.each(["owner", null])(
    "rejects a valid token with role %s",
    async (role) => {
      mockGetRoleForEmail.mockResolvedValue(role);
      const response = await whoami({ sub: "user-1", scope: BOTH_SCOPES });
      expect(response.status).toBe(403);
    }
  );

  it("rejects tokens without a known user", async () => {
    mockedFindUnique.mockResolvedValue(null);
    expect((await whoami({ sub: "gone" })).status).toBe(403);
    expect((await whoami({})).status).toBe(403);
    expect(mockGetRoleForEmail).not.toHaveBeenCalled();
  });

  it("offers every tool to an admin, also with a token from before", async () => {
    mockGetRoleForEmail.mockResolvedValue("admin");
    const all = [...READ_ONLY_TOOLS, ...REGISTRATION_TOOLS].sort();
    expect(await toolNames(BOTH_SCOPES)).toEqual(all);
    expect(await toolNames("plotify:manage")).toEqual(all);
  });

  it("offers only queries to an admin who granted read access", async () => {
    mockGetRoleForEmail.mockResolvedValue("admin");
    expect(await toolNames("plotify:read")).toEqual(READ_ONLY_TOOLS);
  });

  it("offers only queries to the Treasurer, whatever the token says", async () => {
    mockGetRoleForEmail.mockResolvedValue("treasurer");
    expect(await toolNames("plotify:read")).toEqual(READ_ONLY_TOOLS);
    expect(await toolNames(BOTH_SCOPES)).toEqual(READ_ONLY_TOOLS);
  });

  it.each(REGISTRATION_TOOLS)(
    "refuses a direct call to %s from the Treasurer",
    async (name) => {
      mockGetRoleForEmail.mockResolvedValue("treasurer");
      const response = await send(
        "tools/call",
        { name, arguments: {} },
        { sub: "user-1", scope: BOTH_SCOPES }
      );
      expect(await response.text()).toMatch(/not found/i);
    }
  );
});
