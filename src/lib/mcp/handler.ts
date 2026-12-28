import { createMcpHandler } from "@modelcontextprotocol/server";
import prisma from "@/lib/prisma";
import { logger } from "@/lib/logger";
import { translations } from "@/lib/translations";
import { canRegister, getMcpRole, parseScopes } from "./access";
import { createPlotifyMcpServer } from "./server";

/**
 * Serves one MCP request whose access token was already verified. The role is
 * read on every request, so removing or changing a role takes effect immediately,
 * even while the token is still valid.
 */
export async function handleMcpRequest(
  request: Request,
  claims: { sub?: string; scope?: unknown }
): Promise<Response> {
  const user = claims.sub
    ? await prisma.mcpUser.findUnique({
        where: { id: claims.sub },
        select: { email: true },
      })
    : null;

  const role = user && (await getMcpRole(user.email));

  if (!role) {
    logger.warn("MCP request rejected: role without access", {
      component: "handleMcpRequest",
    });
    return Response.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32000, message: translations.mcp.roleRequired },
      },
      { status: 403 }
    );
  }

  const handler = createMcpHandler(() =>
    createPlotifyMcpServer({
      email: user.email,
      role,
      canRegister: canRegister(role, parseScopes(claims.scope)),
    })
  );
  return handler.fetch(request);
}
