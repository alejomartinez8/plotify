import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({
  getRoleForEmail: vi.fn().mockResolvedValue("admin"),
}));
vi.mock("@/lib/prisma", () => {
  const table = () => ({
    findMany: vi.fn(),
    findFirst: vi.fn(),
    groupBy: vi.fn(),
    aggregate: vi.fn(),
  });
  return {
    default: {
      mcpUser: {
        findUnique: vi.fn().mockResolvedValue({ email: "admin@example.com" }),
      },
      lot: table(),
      contribution: table(),
      expense: table(),
      otherIncome: table(),
      quotaConfig: table(),
      receivingAccount: table(),
    },
  };
});

import prisma from "@/lib/prisma";
import { translations } from "@/lib/translations";
import { handleMcpRequest } from "./handler";
import { todayInColombia } from "./queries";

async function rpc(method: string, params: object) {
  const response = await handleMcpRequest(
    new Request("http://localhost:3000/api/mcp", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    }),
    { sub: "user-1", scope: "plotify:manage" }
  );
  const body = await response.text();
  const data = body.match(/^data: (.*)$/m)?.[1] ?? body;
  return JSON.parse(data).result;
}

async function call(name: string, args: object = {}) {
  const result = await rpc("tools/call", { name, arguments: args });
  return {
    isError: Boolean(result.isError),
    text: result.content[0].text as string,
    json: () => JSON.parse(result.content[0].text),
  };
}

const lot = {
  id: "lot-1",
  lotNumber: "12",
  owner: "José Pérez",
  initialWorksDebt: 0,
  stage: 1,
  maintenanceActiveFrom: null,
  payerDocNumber: "8060571",
};

const contribution = {
  id: 1,
  lotId: "lot-1",
  type: "maintenance",
  amount: 60,
  description: "January",
  date: new Date(2026, 0, 5),
  approvalStatus: "pending",
  approvedAt: null,
  signedReceiptAt: null,
  receiptFileId: null,
  receiptFileUrl: null,
  paymentReference: null,
  payerDocNumber: "8060571",
  lot: { lotNumber: "12", owner: "José Pérez" },
};

const quota = {
  id: "q1",
  quotaType: "maintenance",
  amount: 100,
  description: null,
  dueDate: new Date(2026, 0, 1),
  stages: [],
};

describe("MCP read tools", () => {
  beforeEach(() => {
    vi.mocked(prisma.lot.findMany).mockResolvedValue([lot] as never);
    vi.mocked(prisma.lot.findFirst).mockResolvedValue({
      ...lot,
      contributions: [contribution],
    } as never);
    vi.mocked(prisma.contribution.findMany).mockResolvedValue([
      contribution,
    ] as never);
    vi.mocked(prisma.expense.findMany).mockResolvedValue([]);
    vi.mocked(prisma.otherIncome.findMany).mockResolvedValue([]);
    vi.mocked(prisma.quotaConfig.findMany).mockResolvedValue([quota] as never);
  });

  it("marks every tool as read-only except the ones that save", async () => {
    const { tools } = await rpc("tools/list", {});
    expect(tools).toHaveLength(17);
    for (const tool of tools) {
      expect(tool.annotations.readOnlyHint, tool.name).toBe(
        !/^(create|attach|set|update)_/.test(tool.name)
      );
      expect(tool.description, tool.name).toBeTruthy();
    }
  });

  it("finds lots ignoring accents and case", async () => {
    const result = await call("search_lots", { query: "perez" });
    expect(result.json().lots).toEqual([
      {
        lotNumber: "12",
        owner: "José Pérez",
        status: "overdue",
        outstandingBalance: 40,
      },
    ]);
  });

  it("returns a lot statement without identity documents", async () => {
    const result = await call("get_lot_statement", { lotNumber: "12" });
    expect(result.json()).toMatchObject({
      outstandingBalance: 40,
      quotas: [{ status: "partial", paidAmount: 60 }],
      payments: [{ id: 1, hasReceiptFile: false }],
    });
    expect(result.text).not.toContain("8060571");
  });

  it("explains that a lot does not exist", async () => {
    vi.mocked(prisma.lot.findFirst).mockResolvedValue(null);
    const result = await call("get_lot_statement", { lotNumber: "99" });
    expect(result.isError).toBe(true);
    expect(result.text).toBe(translations.mcp.lotNotFound("99"));
  });

  it("reports a database failure instead of a zero balance", async () => {
    vi.mocked(prisma.contribution.groupBy).mockRejectedValue(
      new Error("db down")
    );
    const result = await call("get_fund_balances");
    expect(result.isError).toBe(true);
    expect(result.text).toBe(translations.mcp.queryError);
  });

  it("counts every pending record even when the list is cut", async () => {
    vi.mocked(prisma.contribution.findMany).mockResolvedValue([
      contribution,
      { ...contribution, id: 2, date: new Date(2026, 1, 5) },
    ] as never);
    const result = await call("list_pending", {
      kind: "contribution",
      limit: 1,
    });
    expect(result.json()).toMatchObject({
      total: 2,
      totalAmount: 120,
      shown: 1,
      records: [{ id: 2, date: "2026-02-05" }],
    });
  });

  it("groups possible duplicates once, by reference or by match", async () => {
    vi.mocked(prisma.contribution.findMany).mockResolvedValue([
      { ...contribution, id: 1, paymentReference: "ABC" },
      { ...contribution, id: 2, paymentReference: "abc " },
      { ...contribution, id: 3, amount: 999 },
    ] as never);
    const { total, groups } = (await call("list_possible_duplicates")).json();
    expect(total).toBe(1);
    expect(groups[0].reason).toBe("same_payment_reference");
    expect(groups[0].records.map((r: { id: number }) => r.id)).toEqual([2, 1]);
  });

  it("builds the WhatsApp report of a lot", async () => {
    const result = await call("whatsapp_report", {
      kind: "lot",
      lotNumber: "12",
      allYears: true,
    });
    expect(result.text).toContain("*Lote 12* — José Pérez");
    expect(result.text).toContain("*Total adeudado:*");
  });

  it("asks for the lot when a lot report does not name one", async () => {
    const result = await call("whatsapp_report", { kind: "lot" });
    expect(result.isError).toBe(true);
    expect(result.text).toBe(translations.mcp.lotRequired);
  });
});

describe("todayInColombia", () => {
  it("keeps the Colombian day when UTC is already on the next one", () => {
    const today = todayInColombia(new Date("2027-01-01T02:00:00Z"));
    expect([today.getFullYear(), today.getMonth(), today.getDate()]).toEqual([
      2026, 11, 31,
    ]);
  });
});
