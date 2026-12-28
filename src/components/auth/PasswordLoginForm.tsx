"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import {
  passwordLoginAction,
  PasswordState,
} from "@/lib/actions/password-actions";
import { translations } from "@/lib/translations";
import { CredentialFields } from "./CredentialFields";

export function PasswordLoginForm() {
  const [email, setEmail] = useState("");
  const [state, formAction, isPending] = useActionState<
    PasswordState,
    FormData
  >(passwordLoginAction, {});

  return (
    <form action={formAction} className="space-y-4">
      <CredentialFields email={email} onEmailChange={setEmail} />
      {state.message && (
        <p role="alert" className="text-destructive text-sm">
          {state.message}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? translations.auth.signingIn : translations.password.signIn}
      </Button>
      <p className="text-muted-foreground text-xs">
        {translations.password.forgot}
      </p>
    </form>
  );
}
