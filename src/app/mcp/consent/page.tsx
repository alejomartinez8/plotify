import { headers } from "next/headers";
import { McpConsentActions } from "@/components/mcp/McpConsentActions";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import {
  canRegister,
  getGrantableScopes,
  getMcpRole,
  isMcpScopeSatisfied,
  parseScopes,
} from "@/lib/mcp/access";
import { getMcpAuth } from "@/lib/mcp/auth";
import { MCP_READ_SCOPE } from "@/lib/mcp/config";
import { translations } from "@/lib/translations";

interface McpConsentPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

async function getClientName(clientId: unknown): Promise<string | null> {
  if (typeof clientId !== "string") return null;
  try {
    const client = await getMcpAuth().api.getOAuthClientPublic({
      query: { client_id: clientId },
      headers: await headers(),
    });
    return client?.client_name || null;
  } catch {
    // No session, or a client that is not registered
    return null;
  }
}

/** What the signed-in person may grant, or null if they may grant nothing. */
async function getGrant(scope: unknown) {
  const session = await getMcpAuth().api.getSession({
    headers: await headers(),
  });
  const role = session && (await getMcpRole(session.user.email));
  if (!role) return null;

  const scopes = getGrantableScopes(role, parseScopes(scope));
  if (!isMcpScopeSatisfied(MCP_READ_SCOPE, new Set(scopes))) return null;
  return { scopes, readOnly: !canRegister(role, scopes) };
}

function getHost(url: unknown): string | null {
  if (typeof url !== "string") return null;
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
}

export default async function McpConsentPage({
  searchParams,
}: McpConsentPageProps) {
  const params = await searchParams;
  const t = translations.mcp;
  const clientName = await getClientName(params.client_id);
  const redirectHost = getHost(params.redirect_uri);
  const grant = await getGrant(params.scope);
  const isValid = clientName !== null && redirectHost !== null;

  let description: string = t.consentInvalid;
  if (isValid && grant) {
    description = grant.readOnly
      ? t.consentReadOnly(clientName)
      : t.consentDescription(clientName);
  }

  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>{t.consentTitle}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        {isValid && grant && (
          <CardContent className="space-y-4">
            <p className="text-muted-foreground text-sm">
              {t.consentRedirect}{" "}
              <strong className="text-foreground">{redirectHost}</strong>
            </p>
            <McpConsentActions scopes={grant.scopes} />
          </CardContent>
        )}
      </Card>
    </div>
  );
}

export const metadata = {
  title: translations.mcp.consentTitle,
  robots: { index: false },
};
