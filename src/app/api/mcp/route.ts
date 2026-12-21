import { requireMcpAuth } from "@better-auth/mcp";
import { getMcpAuth } from "@/lib/mcp/auth";
import { MCP_SCOPE, getMcpResource } from "@/lib/mcp/config";
import { handleMcpRequest } from "@/lib/mcp/handler";

const handler = (request: Request) =>
  requireMcpAuth(getMcpAuth(), handleMcpRequest, {
    resource: getMcpResource(),
    requiredScopes: [MCP_SCOPE],
  })(request);

// GET is exported so that clients probing the URL get the 401 challenge
export { handler as GET, handler as POST };
