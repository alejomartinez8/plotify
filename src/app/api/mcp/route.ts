import { requireMcpAuth } from "@better-auth/mcp";
import { getMcpAuth } from "@/lib/mcp/auth";
import { isMcpScopeSatisfied } from "@/lib/mcp/access";
import {
  MCP_MANAGE_SCOPE,
  MCP_READ_SCOPE,
  getMcpResource,
} from "@/lib/mcp/config";
import { handleMcpRequest } from "@/lib/mcp/handler";

const handler = (request: Request) =>
  requireMcpAuth(getMcpAuth(), handleMcpRequest, {
    resource: getMcpResource(),
    requiredScopes: [MCP_READ_SCOPE],
    // Claude asks for both; the consent page grants what the role allows
    challengeScopes: [MCP_READ_SCOPE, MCP_MANAGE_SCOPE],
    isScopeSatisfied: isMcpScopeSatisfied,
  })(request);

// GET is exported so that clients probing the URL get the 401 challenge
export { handler as GET, handler as POST };
