import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

/**
 * A `prepare_*` tool signs the exact data it showed, and `create_*` accepts
 * only that data. This makes the preview mandatory and stops a value from
 * changing between what the admin confirmed and what is saved.
 */

function sign(id: string, subject: string, data: unknown): string {
  const secret = process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET;
  if (!secret) throw new Error("NEXTAUTH_SECRET is not set");
  return createHmac("sha256", secret)
    .update(JSON.stringify(["mcp-confirmation", id, subject, data]))
    .digest("base64url");
}

/** `subject` ties the token to one person and one tool. */
export function createConfirmationToken(
  subject: string,
  data: unknown
): string {
  const id = randomUUID();
  return `${id}.${sign(id, subject, data)}`;
}

export function isValidConfirmationToken(
  token: string,
  subject: string,
  data: unknown
): boolean {
  const [id, signature, ...rest] = token.split(".");
  if (!id || !signature || rest.length > 0) return false;
  const expected = Buffer.from(sign(id, subject, data));
  const received = Buffer.from(signature);
  return (
    expected.length === received.length && timingSafeEqual(expected, received)
  );
}
