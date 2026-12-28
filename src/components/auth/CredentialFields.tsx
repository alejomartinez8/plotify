import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { translations } from "@/lib/translations";

interface CredentialFieldsProps {
  email: string;
  onEmailChange: (email: string) => void;
}

/**
 * Email and password inputs shared by the web and MCP sign-in forms. The
 * email is controlled because React clears a form after its action runs.
 */
export function CredentialFields({
  email,
  onEmailChange,
}: CredentialFieldsProps) {
  const t = translations.password;
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="login-email">{t.email}</Label>
        <Input
          id="login-email"
          name="email"
          type="email"
          autoComplete="username"
          value={email}
          onChange={(event) => onEmailChange(event.target.value)}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="login-password">{t.password}</Label>
        <Input
          id="login-password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </div>
    </>
  );
}
