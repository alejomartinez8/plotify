import NextAuth from "next-auth";
import type { NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { logger } from "@/lib/logger";

declare module "next-auth" {
  interface Session {
    accessToken?: string;
    refreshToken?: string;
    signedInWithPassword?: boolean;
    user: {
      id?: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
}

declare module "@auth/core/jwt" {
  interface JWT {
    accessToken?: string;
    refreshToken?: string;
    passwordVersion?: string;
  }
}

/**
 * Whether the password a session was opened with is still the current one.
 * A failed lookup keeps the session: signing everyone out because the
 * database blinked would be worse, and roles need the database anyway.
 */
async function isPasswordCurrent(
  email: string,
  version: string
): Promise<boolean> {
  try {
    const { getPasswordVersion } = await import("@/lib/database/passwords");
    return (await getPasswordVersion(email)) === version;
  } catch (error) {
    logger.error(
      "Error checking password version",
      error instanceof Error ? error : new Error(String(error)),
      { component: "auth" }
    );
    return true;
  }
}

const ADMIN_EMAILS =
  process.env.ADMIN_EMAILS?.split(",").map((email) => email.trim()) || [];

export const authConfig: NextAuthConfig = {
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      authorization: {
        params: {
          prompt: "consent",
          access_type: "offline",
          response_type: "code",
          scope: [
            "openid",
            "https://www.googleapis.com/auth/userinfo.email",
            "https://www.googleapis.com/auth/userinfo.profile",
            "https://www.googleapis.com/auth/drive.file",
          ].join(" "),
        },
      },
    }),
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize({ email, password }) {
        if (typeof email !== "string" || typeof password !== "string") {
          return null;
        }
        const { verifyPasswordLogin } =
          await import("@/lib/database/passwords");
        return verifyPasswordLogin(email, password);
      },
    }),
  ],
  pages: {
    signIn: "/login",
    error: "/login",
  },
  callbacks: {
    async signIn({ user }) {
      // Allow any Google user, or anyone with a valid password, to sign in
      // Role will be determined by ADMIN_EMAILS list or lot ownership
      if (!user.email) {
        logger.warn("Login attempt without email", {
          component: "signIn",
        });
        return false;
      }

      logger.info("User signed in", {
        component: "signIn",
        email: user.email,
      });
      return true;
    },
    async jwt({ token, account, user }) {
      if (account?.provider === "credentials") {
        token.passwordVersion = (
          user as { passwordVersion?: string }
        ).passwordVersion;
        return token;
      }
      if (token.passwordVersion) {
        const isCurrent = await isPasswordCurrent(
          token.email ?? "",
          token.passwordVersion
        );
        return isCurrent ? token : null;
      }
      if (account) {
        token.accessToken = account.access_token;
        token.refreshToken = account.refresh_token;
      }
      return token;
    },
    async session({ session, token }) {
      session.accessToken = token.accessToken as string;
      session.refreshToken = token.refreshToken as string;
      session.signedInWithPassword = !!token.passwordVersion;
      return session;
    },
  },
  session: {
    strategy: "jwt",
  },
};

export const { auth, signIn, signOut, handlers } = NextAuth(authConfig);

/**
 * Check if user is authenticated (session exists with valid email)
 * Email whitelist validation is already done by NextAuth signIn callback
 */
export async function isAuthenticated(): Promise<boolean> {
  try {
    const session = await auth();
    return !!session?.user?.email;
  } catch (error) {
    logger.error(
      "Error checking authentication",
      error instanceof Error ? error : new Error(String(error)),
      {
        component: "auth",
      }
    );
    return false;
  }
}

export async function requireAuth(): Promise<void> {
  const session = await auth();
  if (!session?.user?.email) {
    throw new Error("Authentication required");
  }
}

/**
 * Get Google Drive tokens from session
 */
export async function getGoogleTokens() {
  try {
    const session = await auth();

    if (!session?.accessToken) {
      return null;
    }

    return {
      access_token: session.accessToken,
      refresh_token: session.refreshToken,
    };
  } catch (error) {
    logger.error(
      "Error getting Google tokens",
      error instanceof Error ? error : new Error(String(error)),
      {
        component: "auth",
      }
    );
    return null;
  }
}

/**
 * Get current user's email from session
 */
export async function getUserEmail(): Promise<string | null> {
  try {
    const session = await auth();
    return session?.user?.email || null;
  } catch (error) {
    logger.error(
      "Error getting user email",
      error instanceof Error ? error : new Error(String(error)),
      {
        component: "auth",
      }
    );
    return null;
  }
}

/**
 * Look up a DB-managed role (admin or treasurer) for an email.
 * Does not cover Admins granted solely via the ADMIN_EMAILS env var
 * safety net — see docs/SPEC-USER-ROLES-CONSOLIDATION.md, 4.3.
 */
export async function getDbUserRole(
  email: string
): Promise<"admin" | "treasurer" | null> {
  try {
    const { getUserByEmail } = await import("@/lib/database/users");

    const user = await getUserByEmail(email);
    return user?.role ?? null;
  } catch (error) {
    logger.error(
      "Error checking user role",
      error instanceof Error ? error : new Error(String(error)),
      {
        component: "auth",
        email,
      }
    );
    return null;
  }
}

/**
 * Check if a user has at least one assigned lot
 */
export async function hasAssignedLot(email: string): Promise<boolean> {
  try {
    // Import prisma here to avoid circular dependencies
    const { default: prisma } = await import("@/lib/prisma");

    const lotCount = await prisma.lot.count({
      where: { ownerEmail: email },
    });

    return lotCount > 0;
  } catch (error) {
    logger.error(
      "Error checking lot assignment",
      error instanceof Error ? error : new Error(String(error)),
      {
        component: "auth",
        email,
      }
    );
    return false;
  }
}

/**
 * Resolve the role of an email. Precedence:
 * 1. Admin: email is in ADMIN_EMAILS (permanent recovery-only safety net —
 *    see docs/SPEC-USER-ROLES-CONSOLIDATION.md, 4.3) or has role "admin"
 *    in the User table.
 * 2. Treasurer: has role "treasurer" in the User table.
 * 3. Owner: authenticated user with at least one assigned lot — derived,
 *    never stored (see docs/SPEC-USER-ROLES-CONSOLIDATION.md, 2.1).
 * 4. null: authenticated user with none of the above.
 *
 * The caller must have verified that the email belongs to the person.
 */
export async function getRoleForEmail(
  email: string
): Promise<"admin" | "treasurer" | "owner" | null> {
  if (ADMIN_EMAILS.includes(email)) {
    return "admin";
  }

  const dbRole = await getDbUserRole(email);
  if (dbRole) {
    return dbRole;
  }

  // Check if user has at least one assigned lot
  const hasLot = await hasAssignedLot(email);
  return hasLot ? "owner" : null;
}

/**
 * Get the current user's role from the session (see getRoleForEmail).
 */
export async function getUserRole(): Promise<
  "admin" | "treasurer" | "owner" | null
> {
  try {
    const email = await getUserEmail();
    if (!email) return null;

    return await getRoleForEmail(email);
  } catch (error) {
    logger.error(
      "Error getting user role",
      error instanceof Error ? error : new Error(String(error)),
      {
        component: "auth",
      }
    );
    return null;
  }
}

/**
 * Check if current user is an admin
 */
export async function isAdmin(): Promise<boolean> {
  const role = await getUserRole();
  return role === "admin";
}

/**
 * Check if current user is a treasurer
 */
export async function isTreasurer(): Promise<boolean> {
  const role = await getUserRole();
  return role === "treasurer";
}

/**
 * Check if current user owns a specific lot
 */
export async function ownsLot(lotId: string): Promise<boolean> {
  try {
    const email = await getUserEmail();
    if (!email) return false;

    // Import prisma here to avoid circular dependencies
    const { default: prisma } = await import("@/lib/prisma");

    const lot = await prisma.lot.findUnique({
      where: { id: lotId },
      select: { ownerEmail: true },
    });

    return lot?.ownerEmail === email;
  } catch (error) {
    logger.error(
      "Error checking lot ownership",
      error instanceof Error ? error : new Error(String(error)),
      {
        component: "auth",
        lotId,
      }
    );
    return false;
  }
}

/**
 * Get all lot IDs owned by the current user
 */
export async function getUserLotIds(): Promise<string[]> {
  try {
    const email = await getUserEmail();
    if (!email) return [];

    // Import prisma here to avoid circular dependencies
    const { default: prisma } = await import("@/lib/prisma");

    const lots = await prisma.lot.findMany({
      where: { ownerEmail: email },
      select: { id: true },
    });

    return lots.map((lot) => lot.id);
  } catch (error) {
    logger.error(
      "Error getting user lot IDs",
      error instanceof Error ? error : new Error(String(error)),
      {
        component: "auth",
      }
    );
    return [];
  }
}

/**
 * Lot IDs the current user may see, or null when access is unrestricted.
 * Admins and treasurers see every lot; owners only their own lots; users
 * without a role see nothing.
 */
export async function getVisibleLotIds(): Promise<string[] | null> {
  const role = await getUserRole();
  if (role === "admin" || role === "treasurer") return null;
  if (role === "owner") return getUserLotIds();
  return [];
}

/**
 * Require admin role, throw error if not admin
 */
export async function requireAdmin(): Promise<void> {
  const admin = await isAdmin();
  if (!admin) {
    throw new Error("Admin access required");
  }
}

/**
 * Require treasurer role, throw error if not treasurer.
 * Approve/unapprove are treasurer-exclusive; admins do not get a
 * fallback here (see docs/SPEC-TREASURER-ROLE.md, 7.2).
 */
export async function requireTreasurer(): Promise<void> {
  const treasurer = await isTreasurer();
  if (!treasurer) {
    throw new Error("Treasurer access required");
  }
}

/**
 * Require lot access, throw error if user doesn't own the lot and is not admin
 */
export async function requireLotAccess(lotId: string): Promise<void> {
  const admin = await isAdmin();
  if (admin) return; // Admins have access to all lots

  const owns = await ownsLot(lotId);
  if (!owns) {
    throw new Error("You don't have permission to access this lot");
  }
}
