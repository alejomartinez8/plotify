import { translations } from "./translations";

export const months = translations.months;

// Fixed destination of the funds: used when the form leaves it empty
export const RECEIPT_WORK_DEFAULTS = {
  workLocation: "Cra 145 #68-520, Parcela Jalisco",
  workDescription:
    "Mantenimiento áreas comunes, cunetas, podas, mantenimiento portón, luces y cámaras",
} as const;
