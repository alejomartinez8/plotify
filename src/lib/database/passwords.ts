import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import prisma from "@/lib/prisma";

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MS = 15 * 60 * 1000;
const LINK_TTL_MS = 48 * 60 * 60 * 1000;
const MAX_PASSWORD_LENGTH = 128;

const normalizeEmail = (email: string) => email.trim().toLowerCase();
const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export interface PasswordLogin {
  id: string;
  email: string;
  name: string | null;
  passwordVersion: string;
}

/**
 * Checks an email and password. Returns null for any failure, taking the same
 * time whether or not the account exists, so emails cannot be discovered.
 */
export async function verifyPasswordLogin(
  rawEmail: string,
  password: string
): Promise<PasswordLogin | null> {
  const email = normalizeEmail(rawEmail);
  if (password.length > MAX_PASSWORD_LENGTH) return null;

  // Counted before checking the password, so parallel guesses cannot get
  // past the limit
  const { count } = await prisma.passwordCredential.updateMany({
    where: {
      email,
      OR: [{ lockedUntil: null }, { lockedUntil: { lte: new Date() } }],
    },
    data: { failedAttempts: { increment: 1 } },
  });
  const credential =
    count > 0
      ? await prisma.passwordCredential.findUnique({ where: { email } })
      : null;

  if (!credential) {
    await hashPassword(password);
    return null;
  }

  if (credential.failedAttempts > MAX_FAILED_ATTEMPTS) {
    await prisma.passwordCredential.updateMany({
      where: { email },
      data: {
        failedAttempts: 0,
        lockedUntil: new Date(Date.now() + LOCK_MS),
      },
    });
    await hashPassword(password);
    return null;
  }

  const isValid = await verifyPassword({
    hash: credential.passwordHash,
    password,
  });
  if (!isValid) return null;

  const [, user] = await Promise.all([
    prisma.passwordCredential.updateMany({
      where: { email },
      data: { failedAttempts: 0, lockedUntil: null },
    }),
    prisma.user.findUnique({ where: { email }, select: { name: true } }),
  ]);
  return {
    id: email,
    email,
    name: user?.name ?? null,
    passwordVersion: credential.version,
  };
}

async function savePassword(
  tx: Prisma.TransactionClient,
  email: string,
  passwordHash: string
): Promise<void> {
  const existing = await tx.passwordCredential.findUnique({
    where: { email },
    select: { email: true },
  });
  const data = {
    passwordHash,
    version: randomUUID(),
    failedAttempts: 0,
    lockedUntil: null,
  };
  await tx.passwordCredential.upsert({
    where: { email },
    create: { email, ...data },
    update: data,
  });

  // Whoever knew the old password may have connected their own Claude
  if (existing) await tx.mcpUser.deleteMany({ where: { email } });
}

/** Sets the password of an email whose owner is already signed in. */
export async function setPassword(
  rawEmail: string,
  password: string
): Promise<void> {
  const passwordHash = await hashPassword(password);
  const email = normalizeEmail(rawEmail);
  await prisma.$transaction(async (tx) => {
    await savePassword(tx, email, passwordHash);
    await tx.passwordLink.deleteMany({ where: { email } });
  });
}

/** Sets a password using a link. Returns false if the link is not valid. */
export async function setPasswordWithLink(
  token: string,
  password: string
): Promise<boolean> {
  const passwordHash = await hashPassword(password);
  const where = { tokenHash: hashToken(token), expiresAt: { gt: new Date() } };

  return prisma.$transaction(async (tx) => {
    const link = await tx.passwordLink.findFirst({ where });
    if (!link) return false;

    // Only one of two simultaneous requests can delete it
    const { count } = await tx.passwordLink.deleteMany({ where });
    if (count === 0) return false;

    await savePassword(tx, link.email, passwordHash);
    return true;
  });
}

/** Creates a single-use link token, replacing any earlier one. */
export async function createPasswordLink(
  rawEmail: string,
  createdBy: string
): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const email = normalizeEmail(rawEmail);
  const data = {
    tokenHash: hashToken(token),
    createdBy,
    expiresAt: new Date(Date.now() + LINK_TTL_MS),
  };
  await prisma.passwordLink.upsert({
    where: { email },
    create: { email, ...data },
    update: data,
  });
  return token;
}

/** Identifies the current password; null when the email has none. */
export async function getPasswordVersion(
  email: string
): Promise<string | null> {
  const credential = await prisma.passwordCredential.findUnique({
    where: { email: normalizeEmail(email) },
    select: { version: true },
  });
  return credential?.version ?? null;
}

export async function getEmailsWithPassword(): Promise<string[]> {
  const credentials = await prisma.passwordCredential.findMany({
    select: { email: true },
  });
  return credentials.map(({ email }) => email);
}

/** Removes the password and any pending link of an email. */
export async function deletePasswordAccess(rawEmail: string): Promise<void> {
  const email = normalizeEmail(rawEmail);
  await prisma.$transaction([
    prisma.passwordLink.deleteMany({ where: { email } }),
    prisma.passwordCredential.deleteMany({ where: { email } }),
  ]);
}
