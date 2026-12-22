import { McpServer } from "@modelcontextprotocol/server";
import { translations } from "@/lib/translations";
import { registerReadTools } from "./read-tools";
import { registerWriteTools } from "./write-tools";

const t = translations.mcp;

export interface McpActor {
  email: string;
  role: "admin";
}

/** Builds the MCP server for one request, acting as the signed-in admin. */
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
  registerWriteTools(server, actor.email);

  return server;
}
