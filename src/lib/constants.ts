import { translations } from "./translations";

export const months = translations.months;

/**
 * Person who receives third-party funds in their personal bank account and
 * signs every third-party funds receipt (see the DIAN receipt template).
 */
export const RECEIPT_ISSUER = {
  name: "SERGIO ALEJANDRO QUINTERO TOBON",
  idLabel: "C.C. 8.060.571",
} as const;

// Fixed destination of the funds: used when the form leaves it empty
export const RECEIPT_WORK_DEFAULTS = {
  workLocation: "Cra 145 #68-520, Parcela Jalisco",
  workDescription:
    "Mantenimiento áreas comunes, cunetas, podas, mantenimiento portón, luces y cámaras",
} as const;
