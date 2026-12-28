import { getRoleForEmail } from "@/lib/auth";
import { MCP_MANAGE_SCOPE, MCP_READ_SCOPE } from "./config";

export type McpRole = "admin" | "treasurer";

/** Role that lets this person use Plotify from Claude, or null if none does. */
export async function getMcpRole(email: string): Promise<McpRole | null> {
  const role = await getRoleForEmail(email);
  return role === "admin" || role === "treasurer" ? role : null;
}

export async function canUseMcp(email: string): Promise<boolean> {
  return (await getMcpRole(email)) !== null;
}

/** Whether the granted scopes cover the required one. */
export function isMcpScopeSatisfied(
  required: string,
  granted: ReadonlySet<string>
): boolean {
  return (
    granted.has(required) ||
    // Admins who connected before the read scope existed only have this one
    (required === MCP_READ_SCOPE && granted.has(MCP_MANAGE_SCOPE))
  );
}

/**
 * Registering needs both the role, which can change at any time, and the
 * scope the person accepted when connecting.
 */
export function canRegister(role: McpRole, scopes: readonly string[]): boolean {
  return role === "admin" && scopes.includes(MCP_MANAGE_SCOPE);
}

/** Scopes the person may grant, out of the ones the client asked for. */
export function getGrantableScopes(
  role: McpRole,
  requested: readonly string[]
): string[] {
  return role === "admin"
    ? [...requested]
    : requested.filter((scope) => scope !== MCP_MANAGE_SCOPE);
}

/** Scopes in a space-separated list, as OAuth sends them. */
export function parseScopes(scope: unknown): string[] {
  return typeof scope === "string" ? scope.split(" ").filter(Boolean) : [];
}
