import { describe, it, expect, vi, beforeEach } from "vitest";

const mockCanUseMcp = vi.fn();
vi.mock("./auth", () => ({
  canUseMcp: (...args: unknown[]) => mockCanUseMcp(...args),
}));
vi.mock("@/lib/prisma", () => ({
  default: { mcpUser: { findUnique: vi.fn() } },
}));

import prisma from "@/lib/prisma";
import { handleMcpRequest } from "./handler";

const mockedFindUnique = vi.mocked(prisma.mcpUser.findUnique);

function toolCall(name: string) {
  return new Request("http://localhost:3000/api/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name, arguments: {} },
    }),
  });
}

describe("handleMcpRequest", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockedFindUnique.mockResolvedValue({
      email: "admin@example.com",
    } as never);
  });

  it("runs whoami as the signed-in admin", async () => {
    mockCanUseMcp.mockResolvedValue(true);
    const response = await handleMcpRequest(toolCall("whoami"), {
      sub: "user-1",
    });
    expect(response.status).toBe(200);
    expect(await response.text()).toContain("admin@example.com");
    expect(mockCanUseMcp).toHaveBeenCalledWith("admin@example.com");
  });

  it("rejects a valid token whose user is no longer an admin", async () => {
    mockCanUseMcp.mockResolvedValue(false);
    const response = await handleMcpRequest(toolCall("whoami"), {
      sub: "user-1",
    });
    expect(response.status).toBe(403);
  });

  it("rejects tokens without a known user", async () => {
    mockedFindUnique.mockResolvedValue(null);
    expect(
      (await handleMcpRequest(toolCall("whoami"), { sub: "gone" })).status
    ).toBe(403);
    expect((await handleMcpRequest(toolCall("whoami"), {})).status).toBe(403);
    expect(mockCanUseMcp).not.toHaveBeenCalled();
  });
});
