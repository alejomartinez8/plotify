"use server";

import { z } from "zod";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { createLot, updateLot, deleteLot, getLots } from "@/lib/database/lots";
import { translations } from "@/lib/translations";
import { logger } from "@/lib/logger";
import { getVisibleLotIds } from "@/lib/auth";
import { filterVisibleLots } from "@/lib/data-visibility";
import { checkAdminAccess } from "./helpers";
import { LotPayerSchema, readPayerFormData } from "@/lib/third-party-receipt";

function isDuplicateLotNumberError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

// Zod schema for validation
const LotSchema = z.object({
  lotNumber: z.string().min(1, translations.errors.required),
  owner: z.string().min(1, translations.errors.ownerRequired),
  ownerEmail: z
    .string()
    .email("Invalid email format")
    .nullable()
    .optional()
    .or(z.literal("")),
  whatsappPhone: z
    .string()
    .regex(/^\d{10,15}$/, translations.errors.whatsappPhoneInvalid)
    .nullable()
    .optional()
    .or(z.literal("")),
  initialWorksDebt: z
    .number()
    .min(0, translations.errors.amountPositive)
    .optional(),
  stage: z.union([z.literal(1), z.literal(2)]).optional(),
  maintenanceActiveFrom: z.string().nullable().optional(),
});

const CreateLot = LotSchema;
const UpdateLot = LotSchema.extend({
  id: z.string().min(1, translations.errors.required),
});

const UpdateInitialDebt = z.object({
  lotId: z.string().min(1, translations.errors.required),
  initialWorksDebt: z.number().min(0, translations.errors.amountPositive),
});

export type State = {
  errors?: Partial<Record<string, string[]>>;
  message?: string | null;
  success?: boolean;
};

export async function createLotAction(
  prevState: State,
  formData: FormData
): Promise<State> {
  const actionTimer = logger.timer("Create Lot Action");

  const adminError = await checkAdminAccess<State>(
    actionTimer,
    "Admin access required to create lots"
  );
  if (adminError) return adminError;

  // Extract and validate data
  const rawData = {
    lotNumber: formData.get("lotNumber"),
    owner: formData.get("owner"),
    ownerEmail: (formData.get("ownerEmail") as string)?.trim() || null,
    whatsappPhone: (formData.get("whatsappPhone") as string)?.trim() || null,
    initialWorksDebt: parseInt(formData.get("initialWorksDebt") as string) || 0,
    stage: parseInt(formData.get("stage") as string) || 1,
    maintenanceActiveFrom:
      (formData.get("maintenanceActiveFrom") as string) || null,
  };

  const validatedFields = CreateLot.safeParse(rawData);
  const payer = LotPayerSchema.safeParse(readPayerFormData(formData));

  if (!validatedFields.success || !payer.success) {
    const errors = {
      ...(validatedFields.success
        ? {}
        : validatedFields.error.flatten().fieldErrors),
      ...(payer.success ? {} : payer.error.flatten().fieldErrors),
    };
    logger.error("Lot validation failed", new Error("Validation error"), {
      component: "createLotAction",
      errors,
    });

    actionTimer.end();
    return {
      errors,
      message: `${translations.errors.missingFields}. Failed to create lot.`,
      success: false,
    };
  }

  const {
    lotNumber,
    owner,
    ownerEmail,
    whatsappPhone,
    initialWorksDebt,
    stage,
    maintenanceActiveFrom,
  } = validatedFields.data;

  try {
    await createLot({
      lotNumber,
      owner,
      ownerEmail,
      whatsappPhone: whatsappPhone || null,
      initialWorksDebt,
      stage,
      maintenanceActiveFrom,
      ...payer.data,
    });
  } catch (error) {
    const errorInstance =
      error instanceof Error ? error : new Error(String(error));
    logger.error("Database error during lot creation", errorInstance, {
      component: "createLotAction",
      lotNumber,
    });
    actionTimer.end();

    if (isDuplicateLotNumberError(error)) {
      return {
        errors: { lotNumber: [translations.errors.lotNumberExists] },
        message: translations.errors.lotNumberExists,
        success: false,
      };
    }

    return {
      message: `${translations.errors.database}: Failed to create lot.`,
      success: false,
    };
  }

  revalidatePath("/lots");
  revalidatePath("/");
  actionTimer.end();

  return { message: `${translations.messages.created}.`, success: true };
}

export async function updateLotAction(
  prevState: State,
  formData: FormData
): Promise<State> {
  const actionTimer = logger.timer("Update Lot Action");

  const adminError = await checkAdminAccess<State>(
    actionTimer,
    "Admin access required to update lots"
  );
  if (adminError) return adminError;

  const rawData = {
    id: formData.get("id"),
    lotNumber: formData.get("lotNumber"),
    owner: formData.get("owner"),
    ownerEmail: (formData.get("ownerEmail") as string)?.trim() || null,
    whatsappPhone: (formData.get("whatsappPhone") as string)?.trim() || null,
    initialWorksDebt: parseInt(formData.get("initialWorksDebt") as string) || 0,
    stage: parseInt(formData.get("stage") as string) || 1,
    maintenanceActiveFrom:
      (formData.get("maintenanceActiveFrom") as string) || null,
  };

  const validatedFields = UpdateLot.safeParse(rawData);
  const payer = LotPayerSchema.safeParse(readPayerFormData(formData));

  if (!validatedFields.success || !payer.success) {
    const errors = {
      ...(validatedFields.success
        ? {}
        : validatedFields.error.flatten().fieldErrors),
      ...(payer.success ? {} : payer.error.flatten().fieldErrors),
    };
    logger.error(
      "Lot update validation failed",
      new Error("Validation error"),
      {
        component: "updateLotAction",
        errors,
      }
    );

    actionTimer.end();
    return {
      errors,
      message: `${translations.errors.missingFields}. Failed to update lot.`,
      success: false,
    };
  }

  const {
    id,
    lotNumber,
    owner,
    ownerEmail,
    whatsappPhone,
    initialWorksDebt,
    stage,
    maintenanceActiveFrom,
  } = validatedFields.data;

  try {
    await updateLot(id, {
      lotNumber,
      owner,
      ownerEmail,
      whatsappPhone: whatsappPhone || null,
      initialWorksDebt,
      stage,
      maintenanceActiveFrom,
      ...payer.data,
    });
  } catch (error) {
    const errorInstance =
      error instanceof Error ? error : new Error(String(error));
    logger.error("Database error during lot update", errorInstance, {
      component: "updateLotAction",
      lotId: id,
      lotNumber,
    });
    actionTimer.end();

    if (isDuplicateLotNumberError(error)) {
      return {
        errors: { lotNumber: [translations.errors.lotNumberExists] },
        message: translations.errors.lotNumberExists,
        success: false,
      };
    }

    return {
      message: `${translations.errors.database}: Failed to update lot.`,
      success: false,
    };
  }

  revalidatePath("/lots");
  revalidatePath("/");
  actionTimer.end();

  return { message: `${translations.messages.updated}.`, success: true };
}

export async function deleteLotAction(id: string) {
  const actionTimer = logger.timer("Delete Lot Action");

  const adminError = await checkAdminAccess<State>(
    actionTimer,
    "Admin access required to delete lots"
  );
  if (adminError) return adminError;

  try {
    await deleteLot(id);
    revalidatePath("/lots");
    revalidatePath("/");
    actionTimer.end();

    return { message: `${translations.messages.deleted}.`, success: true };
  } catch (error) {
    const errorInstance =
      error instanceof Error ? error : new Error(String(error));
    logger.error("Database error during lot deletion", errorInstance, {
      component: "deleteLotAction",
      lotId: id,
    });
    actionTimer.end();

    return {
      message: `${translations.errors.database}: Failed to delete lot.`,
      success: false,
    };
  }
}

export async function updateInitialDebtAction(
  prevState: State,
  formData: FormData
): Promise<State> {
  const actionTimer = logger.timer("Update Initial Debt Action");

  const adminError = await checkAdminAccess<State>(
    actionTimer,
    "Admin access required to update initial debt"
  );
  if (adminError) return adminError;

  const rawData = {
    lotId: formData.get("lotId"),
    initialWorksDebt: parseInt(formData.get("initialWorksDebt") as string) || 0,
  };

  const validatedFields = UpdateInitialDebt.safeParse(rawData);

  if (!validatedFields.success) {
    logger.error(
      "Initial debt update validation failed",
      new Error("Validation error"),
      {
        component: "updateInitialDebtAction",
        errors: validatedFields.error.flatten().fieldErrors,
      }
    );

    actionTimer.end();
    return {
      errors: validatedFields.error.flatten().fieldErrors,
      message: `${translations.errors.missingFields}. Failed to update initial debt.`,
      success: false,
    };
  }

  const { lotId, initialWorksDebt } = validatedFields.data;

  try {
    await updateLot(lotId, { initialWorksDebt });
  } catch (error) {
    const errorInstance =
      error instanceof Error ? error : new Error(String(error));
    logger.error("Database error during initial debt update", errorInstance, {
      component: "updateInitialDebtAction",
      lotId,
      initialWorksDebt,
    });
    actionTimer.end();

    return {
      message: `${translations.errors.database}: Failed to update initial debt.`,
      success: false,
    };
  }

  revalidatePath("/admin/initial-debt");
  revalidatePath("/");
  actionTimer.end();

  return { message: `${translations.messages.updated}.`, success: true };
}

export async function getLotsAction() {
  const actionTimer = logger.timer("Get Lots Action");

  try {
    const [lots, visibleLotIds] = await Promise.all([
      getLots(),
      getVisibleLotIds(),
    ]);
    actionTimer.end();
    return filterVisibleLots(lots, visibleLotIds);
  } catch (error) {
    const errorInstance =
      error instanceof Error ? error : new Error(String(error));
    logger.error("Database error fetching lots", errorInstance, {
      component: "getLotsAction",
    });
    actionTimer.end();

    return [];
  }
}
