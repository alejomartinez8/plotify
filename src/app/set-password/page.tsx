import { SetPasswordFromLink } from "@/components/auth/SetPasswordFromLink";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { translations } from "@/lib/translations";

export default function SetPasswordPage() {
  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>{translations.password.linkTitle}</CardTitle>
          <CardDescription>
            {translations.password.linkDescription}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SetPasswordFromLink />
        </CardContent>
      </Card>
    </div>
  );
}

export const metadata = {
  title: translations.password.linkTitle,
  robots: { index: false },
};
