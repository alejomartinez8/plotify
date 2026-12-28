"use server";

import { redirect } from "next/navigation";
import { AuthError } from "next-auth";
import { auth, signIn } from "@/lib/auth";
import {
  getPasswordVersion,
  setPassword,
  setPasswordWithLink,
  verifyPasswordLogin,
} from "@/lib/database/passwords";
import { logger } from "@/lib/logger";
import { NewPasswordSchema } from "@/lib/password-policy";
import { translations } from "@/lib/translations";

export type PasswordState = {
  success?: boolean;
  message?: string | null;
  errors?: {
    currentPassword?: string[];
    password?: string[];
    confirmPassword?: string[];
  };
};

const text = (formData: FormData, name: string) =>
  String(formData.get(name) ?? "");

const parseNewPassword = (formData: FormData) =>
  NewPasswordSchema.safeParse({
    password: text(formData, "password"),
    confirmPassword: text(formData, "confirmPassword"),
  });

function databaseError(error: unknown, component: string): PasswordState {
  logger.error(
    "Password action failed",
    error instanceof Error ? error : new Error(String(error)),
    { component }
  );
  return { success: false, message: translations.errors.database };
}

export async function passwordLoginAction(
  _prevState: PasswordState,
  formData: FormData
): Promise<PasswordState> {
  try {
    await signIn("credentials", {
      email: text(formData, "email"),
      password: text(formData, "password"),
      redirectTo: "/",
    });
    return { success: true };
  } catch (error) {
    // A successful sign-in also throws: that is how Next.js redirects
    if (!(error instanceof AuthError)) throw error;
    if (error.type !== "CredentialsSignin") {
      return databaseError(error, "passwordLoginAction");
    }
    return { success: false, message: translations.password.invalidLogin };
  }
}

/** Creates or changes the password of the signed-in person. */
export async function changePasswordAction(
  _prevState: PasswordState,
  formData: FormData
): Promise<PasswordState> {
  const session = await auth();
  const email = session?.user?.email;
  if (!email) {
    return { success: false, message: translations.errors.unauthorized };
  }

  const validated = parseNewPassword(formData);
  if (!validated.success) {
    return { success: false, errors: validated.error.flatten().fieldErrors };
  }
  const { password } = validated.data;

  try {
    if (
      (await getPasswordVersion(email)) &&
      !(await verifyPasswordLogin(email, text(formData, "currentPassword")))
    ) {
      return {
        success: false,
        errors: { currentPassword: [translations.password.currentInvalid] },
      };
    }

    await setPassword(email, password);

    // The change ended this session if it was opened with the old password.
    // Google sessions stay as they are, with their access to Drive.
    if (session.signedInWithPassword) {
      await signIn("credentials", { email, password, redirect: false });
    }
  } catch (error) {
    return databaseError(error, "changePasswordAction");
  }

  // A redirect, because rendering the page in this same response would still
  // see the old session cookie and send the person to the login page
  redirect("/account/password?saved=1");
}

/** Sets a password from a link; the link itself is the authorization. */
export async function setPasswordWithLinkAction(
  _prevState: PasswordState,
  formData: FormData
): Promise<PasswordState> {
  const validated = parseNewPassword(formData);
  if (!validated.success) {
    return { success: false, errors: validated.error.flatten().fieldErrors };
  }

  try {
    const isSaved = await setPasswordWithLink(
      text(formData, "token"),
      validated.data.password
    );
    return isSaved
      ? { success: true, message: translations.password.saved }
      : { success: false, message: translations.password.linkInvalid };
  } catch (error) {
    return databaseError(error, "setPasswordWithLinkAction");
  }
}
