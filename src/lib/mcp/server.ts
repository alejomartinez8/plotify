import { McpServer } from "@modelcontextprotocol/server";
import { translations } from "@/lib/translations";
import type { McpRole } from "./access";
import { registerReadTools, registerReceivingAccountsTool } from "./read-tools";
import { registerWriteTools } from "./write-tools";

const t = translations.mcp;

export interface McpActor {
  email: string;
  role: McpRole;
  /** Without it, the tools that save or prepare a change do not exist. */
  canRegister: boolean;
}

/** Builds the MCP server for one request, acting as the signed-in person. */
export function createPlotifyMcpServer(actor: McpActor): McpServer {
  const server = new McpServer({ name: "plotify", version: "1.0.0" });

  server.registerTool(
    "whoami",
    {
      title: t.whoamiTitle,
      description: t.whoamiDescription,
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => ({
      content: [
        {
          type: "text",
          text: JSON.stringify({ email: actor.email, role: actor.role }),
        },
      ],
    })
  );

  registerReadTools(server);
  if (actor.canRegister) {
    registerReceivingAccountsTool(server);
    registerWriteTools(server, actor.email);
  }

  return server;
}
