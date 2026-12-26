/** Scope an MCP client must be granted to call the Plotify tools. */
export const MCP_SCOPE = "plotify:manage";

export const MCP_AUTH_BASE_PATH = "/api/mcp-auth";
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
 * Google client used to sign in to the MCP. It can have its own, separate
 * from the web app's. The pair is taken whole: an id with the secret of
 * another client never works.
 */
export function getGoogleClient(env: NodeJS.ProcessEnv = process.env): {
  clientId: string;
  clientSecret: string;
} {
  if (env.MCP_GOOGLE_CLIENT_ID && env.MCP_GOOGLE_CLIENT_SECRET) {
    return {
      clientId: env.MCP_GOOGLE_CLIENT_ID.trim(),
      clientSecret: env.MCP_GOOGLE_CLIENT_SECRET.trim(),
    };
  }
  return {
    clientId: env.GOOGLE_CLIENT_ID!,
    clientSecret: env.GOOGLE_CLIENT_SECRET!,
  };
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
