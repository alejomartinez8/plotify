/** Query Plotify. Granted to admins and to the Treasurer. */
export const MCP_READ_SCOPE = "plotify:read";
/** Query and register. It includes MCP_READ_SCOPE; only for admins. */
export const MCP_MANAGE_SCOPE = "plotify:manage";

export const MCP_AUTH_BASE_PATH = "/api/mcp-auth";
/** Relative to MCP_AUTH_BASE_PATH. */
export const PASSWORD_SIGN_IN_PATH = "/sign-in/password";
export const MCP_PATH = "/api/mcp";
export const MCP_LOGIN_PATH = "/mcp/login";
export const MCP_CONSENT_PATH = "/mcp/consent";

/** Hosts whose published client metadata may identify an MCP client. */
const ALLOWED_CLIENT_HOSTS = ["claude.ai", "claude.com"];

/** Public origin of the app, without a trailing slash. */
export function getAppOrigin(env: NodeJS.ProcessEnv = process.env): string {
  if (env.NEXTAUTH_URL) return new URL(env.NEXTAUTH_URL).origin;
  if (env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  return "http://localhost:3000";
}

/** Canonical MCP server URL: the address people enter in Claude. */
export function getMcpResource(env: NodeJS.ProcessEnv = process.env): string {
  return `${getAppOrigin(env)}${MCP_PATH}`;
}

/**
 * Whether a Client ID Metadata Document may register an MCP client. Only
 * Claude is accepted, so no other application can ask for access.
 */
export function isAllowedClientMetadataUrl(clientIdUrl: string): boolean {
  try {
    const url = new URL(clientIdUrl);
    return (
      url.protocol === "https:" && ALLOWED_CLIENT_HOSTS.includes(url.hostname)
    );
  } catch {
    return false;
  }
}
