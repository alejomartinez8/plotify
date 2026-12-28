"use client";

import { useSyncExternalStore } from "react";
import { NewPasswordForm } from "@/components/auth/NewPasswordForm";
import { Button } from "@/components/ui/Button";
import { setPasswordWithLinkAction } from "@/lib/actions/password-actions";
import { translations } from "@/lib/translations";

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

/** The link's token travels after "#", which only the browser can read. */
export function SetPasswordFromLink() {
  const token = useSyncExternalStore(
    subscribe,
    () => window.location.hash.slice(1),
    () => null
  );

  if (token === null) return null;
  if (!token) {
    return (
      <p role="alert" className="text-destructive text-sm">
        {translations.password.linkInvalid}
      </p>
    );
  }

  return (
    <NewPasswordForm
      action={setPasswordWithLinkAction}
      token={token}
      onSaved={
        <Button asChild className="w-full">
          <a href="/login">{translations.password.goToLogin}</a>
        </Button>
      }
    />
  );
}
