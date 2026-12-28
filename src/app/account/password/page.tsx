import { redirect } from "next/navigation";
import { NewPasswordForm } from "@/components/auth/NewPasswordForm";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { changePasswordAction } from "@/lib/actions/password-actions";
import { getUserEmail } from "@/lib/auth";
import { getPasswordVersion } from "@/lib/database/passwords";
import { translations } from "@/lib/translations";

interface MyPasswordPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function MyPasswordPage({
  searchParams,
}: MyPasswordPageProps) {
  const { saved } = await searchParams;
  const email = await getUserEmail();
  if (!email) redirect("/login");

  const hasPassword = (await getPasswordVersion(email)) !== null;
  const t = translations.password;

  return (
    <div className="mx-auto w-full max-w-md px-4 py-8">
      <Card>
        <CardHeader>
          <CardTitle>{hasPassword ? t.changeTitle : t.createTitle}</CardTitle>
          <CardDescription>
            {hasPassword ? t.changeDescription : t.createDescription(email)}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {saved && (
            <p role="status" className="text-sm text-emerald-600">
              {t.saved}
            </p>
          )}
          <NewPasswordForm
            action={changePasswordAction}
            askCurrentPassword={hasPassword}
            email={email}
          />
        </CardContent>
      </Card>
    </div>
  );
}

export const metadata = { title: translations.password.myPassword };
