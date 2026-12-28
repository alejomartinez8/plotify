"use client";

import { useActionState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import type { PasswordState } from "@/lib/actions/password-actions";
import { translations } from "@/lib/translations";

interface NewPasswordFormProps {
  action: (state: PasswordState, formData: FormData) => Promise<PasswordState>;
  askCurrentPassword?: boolean;
  /** Email the password is for, so password managers save both. */
  email?: string;
  token?: string;
  /** Shown instead of the form once the password is saved. */
  onSaved?: ReactNode;
}

type FieldName = "currentPassword" | "password" | "confirmPassword";

export function NewPasswordForm({
  action,
  askCurrentPassword = false,
  email,
  token,
  onSaved,
}: NewPasswordFormProps) {
  const t = translations.password;
  const [state, formAction, isPending] = useActionState<
    PasswordState,
    FormData
  >(action, {});

  if (state.success && onSaved) {
    return (
      <div className="space-y-4">
        <p role="status" className="text-sm text-emerald-600">
          {state.message}
        </p>
        {onSaved}
      </div>
    );
  }

  const renderField = (name: FieldName, label: string, hint?: string) => (
    <div className="space-y-2">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        type="password"
        autoComplete={
          name === "currentPassword" ? "current-password" : "new-password"
        }
        required
        disabled={isPending}
      />
      {hint && <p className="text-muted-foreground text-xs">{hint}</p>}
      {state.errors?.[name] && (
        <p role="alert" className="text-destructive text-sm">
          {state.errors[name][0]}
        </p>
      )}
    </div>
  );

  return (
    <form action={formAction} className="space-y-4">
      {token && <input type="hidden" name="token" value={token} />}
      {email && (
        <input
          type="email"
          name="username"
          autoComplete="username"
          value={email}
          readOnly
          hidden
        />
      )}
      {askCurrentPassword && renderField("currentPassword", t.currentPassword)}
      {renderField("password", t.newPassword, t.rules)}
      {renderField("confirmPassword", t.confirmPassword)}
      {state.message && (
        <p
          role={state.success ? "status" : "alert"}
          className={
            state.success
              ? "text-sm text-emerald-600"
              : "text-destructive text-sm"
          }
        >
          {state.message}
        </p>
      )}
      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? translations.status.processing : t.save}
      </Button>
    </form>
  );
}
