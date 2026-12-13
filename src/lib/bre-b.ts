import { BreBKeyType } from "@/types/receiving-accounts.types";

/**
 * Normalizes a Bre-B key as people type it: phones lose spaces, dashes and
 * the +57 prefix; emails are lowercased; documents keep digits only.
 */
export function normalizeBreBKey(type: BreBKeyType, key: string): string {
  const value = key.trim();
  switch (type) {
    case "phone":
      return value.replace(/[\s()-]/g, "").replace(/^\+?57(?=3\d{9}$)/, "");
    case "email":
      return value.toLowerCase();
    case "document":
    case "merchant":
      return value.replace(/[\s.]/g, "");
    case "alphanumeric":
      return value.startsWith("@") ? value : `@${value}`;
  }
}

const BRE_B_KEY_PATTERNS: Record<BreBKeyType, RegExp> = {
  // Colombian mobile numbers: 10 digits starting with 3
  phone: /^3\d{9}$/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  document: /^[A-Za-z0-9]{5,15}$/,
  // Alphanumeric keys start with @
  alphanumeric: /^@[A-Za-z0-9._-]{3,30}$/,
  merchant: /^[A-Za-z0-9]{3,20}$/,
};

export function isValidBreBKey(type: BreBKeyType, key: string): boolean {
  return BRE_B_KEY_PATTERNS[type].test(key);
}
