import { z } from "zod";
import { translations } from "@/lib/translations";

/** Rules for a new password and its confirmation. */
export const NewPasswordSchema = z
  .object({
    password: z
      .string()
      .min(10, translations.password.tooShort)
      .max(128, translations.password.tooLong),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: translations.password.mismatch,
  });
