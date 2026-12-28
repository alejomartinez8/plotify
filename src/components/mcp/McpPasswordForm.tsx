"use client";

import { useState, type FormEvent } from "react";
import { CredentialFields } from "@/components/auth/CredentialFields";
import { Button } from "@/components/ui/Button";
import { signInWithPassword } from "@/lib/mcp/auth-client";
import { translations } from "@/lib/translations";

export function McpPasswordForm() {
  const [email, setEmail] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    setIsPending(true);
    setError(null);

    const result = await signInWithPassword(email, String(password ?? ""));
    // On success the browser is already leaving for the next step
    if (result.error) {
      const { status, message } = result.error;
      setError(
        (status === 401 || status === 403) && message
          ? message
          : translations.mcp.requestError
      );
      setIsPending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <CredentialFields email={email} onEmailChange={setEmail} />
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? translations.auth.signingIn : translations.password.signIn}
      </Button>
    </form>
  );
}
