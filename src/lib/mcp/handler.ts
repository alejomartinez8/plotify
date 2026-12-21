import { createMcpHandler } from "@modelcontextprotocol/server";
import prisma from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { translations } from "@/lib/translations";
import { canUseMcp } from "./auth";
import { createPlotifyMcpServer } from "./server";

/**
 * Serves one MCP request whose access token was already verified. The role is
 * read on every request, so removing an admin takes effect immediately, even
 * while their token is still valid.
 */
export async function handleMcpRequest(
  request: Request,
  claims: { sub?: string }
): Promise<Response> {
  const user = claims.sub
    ? await prisma.mcpUser.findUnique({
        where: { id: claims.sub },
        select: { email: true },
      })
    : null;

  if (!user || !(await canUseMcp(user.email))) {
    logger.warn("MCP request rejected: admin role required", {
      component: "handleMcpRequest",
    });
    return Response.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32000, message: translations.mcp.adminRequired },
      },
      { status: 403 }
    );
  }

  const handler = createMcpHandler(() =>
    createPlotifyMcpServer({ email: user.email, role: "admin" })
  );
  return handler.fetch(request);
}
