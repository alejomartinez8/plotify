import { headers } from "next/headers";
import { McpConsentActions } from "@/components/mcp/McpConsentActions";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { getMcpAuth } from "@/lib/mcp/auth";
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
  const isValid = clientName !== null && redirectHost !== null;

  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>{t.consentTitle}</CardTitle>
          <CardDescription>
            {isValid ? t.consentDescription(clientName) : t.consentInvalid}
          </CardDescription>
        </CardHeader>
        {isValid && (
          <CardContent className="space-y-4">
            <p className="text-muted-foreground text-sm">
              {t.consentRedirect}{" "}
              <strong className="text-foreground">{redirectHost}</strong>
            </p>
            <McpConsentActions />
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
