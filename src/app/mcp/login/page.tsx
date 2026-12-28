import { McpLoginButton } from "@/components/mcp/McpLoginButton";
import { McpPasswordForm } from "@/components/mcp/McpPasswordForm";
import { OrDivider } from "@/components/auth/OrDivider";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { translations } from "@/lib/translations";

interface McpLoginPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function McpLoginPage({
  searchParams,
}: McpLoginPageProps) {
  const { error } = await searchParams;
  const t = translations.mcp;

  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>{t.loginTitle}</CardTitle>
          <CardDescription>
            {error ? t.loginError : t.loginDescription}
          </CardDescription>
        </CardHeader>
        {!error && (
          <CardContent className="space-y-4">
            <McpPasswordForm />
            <OrDivider />
            <McpLoginButton />
          </CardContent>
        )}
      </Card>
    </div>
  );
}

export const metadata = {
  title: translations.mcp.loginTitle,
  robots: { index: false },
};
