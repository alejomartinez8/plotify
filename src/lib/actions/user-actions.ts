"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import {
  createUser,
  deleteUser,
  getUserById,
  updateUser,
} from "@/lib/database/users";
import {
  createPasswordLink,
  deletePasswordAccess,
} from "@/lib/database/passwords";
import { getAppOrigin } from "@/lib/mcp/config";
import { translations } from "@/lib/translations";
import { logger } from "@/lib/logger";
import { getUserEmail } from "@/lib/auth";
import { checkAdminAccess } from "./helpers";

const UserSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email(translations.errors.userEmailInvalid),
  name: z.string().optional(),
  role: z.enum(["admin", "treasurer"], {
    message: translations.errors.userRoleRequired,
  }),
});

const UpdateUserSchema = UserSchema.extend({
  id: z.string().min(1, translations.errors.required),
});

export type UserState = {
  errors?: {
    email?: string[];
    name?: string[];
    role?: string[];
  };
  message?: string | null;
  success?: boolean;
};

export async function createUserAction(
  prevState: UserState,
  formData: FormData
): Promise<UserState> {
  const actionTimer = logger.timer("Create User Action");

  const adminError = await checkAdminAccess<UserState>(
    actionTimer,
    "Admin access required to manage users"
  );
  if (adminError) return adminError;

  const validatedFields = UserSchema.safeParse({
    email: formData.get("email"),
    name: formData.get("name"),
    role: formData.get("role"),
  });

  if (!validatedFields.success) {
    actionTimer.end();
    return {
      errors: validatedFields.error.flatten().fieldErrors,
      message: translations.errors.missingFields,
      success: false,
    };
  }

  const { email, name, role } = validatedFields.data;

  try {
    const result = await createUser({ email, name: name || null, role });

    if (!result) {
      actionTimer.end();
      return {
        success: false,
        message: translations.errors.userAlreadyExists,
      };
    }
  } catch (error) {
    logger.error(
      "Database error during user creation",
      error instanceof Error ? error : new Error(String(error)),
      { component: "createUserAction" }
    );
    actionTimer.end();
    return {
      success: false,
      message: translations.errors.userAlreadyExists,
    };
  }

  revalidatePath("/admin");
  actionTimer.end();
  return { success: true, message: `${translations.messages.created}.` };
}

export async function updateUserAction(
  prevState: UserState,
  formData: FormData
): Promise<UserState> {
  const actionTimer = logger.timer("Update User Action");

  const adminError = await checkAdminAccess<UserState>(
    actionTimer,
    "Admin access required to manage users"
  );
  if (adminError) return adminError;

  const validatedFields = UpdateUserSchema.safeParse({
    id: formData.get("id"),
    email: formData.get("email"),
    name: formData.get("name"),
    role: formData.get("role"),
  });

  if (!validatedFields.success) {
    actionTimer.end();
    return {
      errors: validatedFields.error.flatten().fieldErrors,
      message: translations.errors.missingFields,
      success: false,
    };
  }

  const { id, email, name, role } = validatedFields.data;

  // Guard against self-lockout-by-accident, same reasoning as deletion
  // (docs/SPEC-USER-ROLES-CONSOLIDATION.md, 5.4): an admin can't change
  // their own role away from admin here.
  const [currentEmail, existing] = await Promise.all([
    getUserEmail(),
    getUserById(id),
  ]);
  if (
    existing &&
    currentEmail &&
    existing.email === currentEmail &&
    role !== existing.role
  ) {
    actionTimer.end();
    return {
      success: false,
      message: translations.errors.cannotChangeOwnRole,
    };
  }

  try {
    const result = await updateUser(id, { email, name: name || null, role });

    if (!result) {
      actionTimer.end();
      return {
        success: false,
        message: translations.errors.userAlreadyExists,
      };
    }

    // The password belongs to the previous email
    if (existing && existing.email.toLowerCase() !== email) {
      await deletePasswordAccess(existing.email);
    }
  } catch (error) {
    logger.error(
      "Database error during user update",
      error instanceof Error ? error : new Error(String(error)),
      { component: "updateUserAction" }
    );
    actionTimer.end();
    return {
      success: false,
      message: translations.errors.userAlreadyExists,
    };
  }

  revalidatePath("/admin");
  actionTimer.end();
  return { success: true, message: `${translations.messages.updated}.` };
}

export async function deleteUserAction(id: string): Promise<UserState> {
  const actionTimer = logger.timer("Delete User Action");

  const adminError = await checkAdminAccess<UserState>(
    actionTimer,
    "Admin access required to manage users"
  );
  if (adminError) return adminError;

  // Guard against self-lockout-by-accident: an admin can't remove their
  // own row here (another admin has to). The ADMIN_EMAILS env var stays
  // a full recovery path regardless — see
  // docs/SPEC-USER-ROLES-CONSOLIDATION.md, 4.3 and 5.4.
  const [currentEmail, target] = await Promise.all([
    getUserEmail(),
    getUserById(id),
  ]);
  if (target && currentEmail && target.email === currentEmail) {
    actionTimer.end();
    return {
      success: false,
      message: translations.errors.cannotRemoveSelf,
    };
  }

  try {
    const result = await deleteUser(id);

    if (!result) {
      actionTimer.end();
      return {
        success: false,
        message: `${translations.errors.database}: Failed to delete user.`,
      };
    }

    if (target) await deletePasswordAccess(target.email);

    revalidatePath("/admin");
    actionTimer.end();
    return { success: true, message: `${translations.messages.deleted}.` };
  } catch (error) {
    logger.error(
      "Database error during user deletion",
      error instanceof Error ? error : new Error(String(error)),
      { component: "deleteUserAction" }
    );
    actionTimer.end();
    return {
      success: false,
      message: `${translations.errors.database}: Failed to delete user.`,
    };
  }
}

export type PasswordLinkState = {
  success: boolean;
  message?: string | null;
  url?: string;
};

/**
 * Creates the link a user opens to choose their password, both the first time
 * and to reset it. The admin sends it, so no password is ever shared.
 */
export async function createPasswordLinkAction(
  userId: string
): Promise<PasswordLinkState> {
  const actionTimer = logger.timer("Create Password Link Action");

  const adminError = await checkAdminAccess<PasswordLinkState>(
    actionTimer,
    "Admin access required to manage users"
  );
  if (adminError) return adminError;

  try {
    const [createdBy, user] = await Promise.all([
      getUserEmail(),
      getUserById(userId),
    ]);
    if (!createdBy || !user) {
      return { success: false, message: translations.errors.database };
    }

    const token = await createPasswordLink(user.email, createdBy);
    logger.info("Password link created", {
      component: "createPasswordLinkAction",
      email: user.email,
      createdBy,
    });
    // The token goes after "#" so it never reaches server logs
    return {
      success: true,
      url: `${getAppOrigin()}/set-password#${token}`,
    };
  } catch (error) {
    logger.error(
      "Database error during password link creation",
      error instanceof Error ? error : new Error(String(error)),
      { component: "createPasswordLinkAction" }
    );
    return { success: false, message: translations.errors.database };
  } finally {
    actionTimer.end();
  }
}
