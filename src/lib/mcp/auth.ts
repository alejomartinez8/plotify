import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { jwt } from "better-auth/plugins";
import { cimd } from "@better-auth/cimd";
import { fetchClientMetadataResource } from "@better-auth/cimd/node";
import { mcp } from "@better-auth/mcp";
import prisma from "@/lib/prisma";
import { canUseMcp } from "./access";
import { passwordSignIn } from "./password-sign-in";
import {
  MCP_AUTH_BASE_PATH,
  MCP_CONSENT_PATH,
  MCP_LOGIN_PATH,
  MCP_MANAGE_SCOPE,
  MCP_READ_SCOPE,
  getAppOrigin,
  getMcpResource,
  isAllowedClientMetadataUrl,
} from "./config";

/**
 * The MCP only needs to know who signed in, so Google tokens are never
 * stored.
 */
export function withoutProviderTokens<T extends object>(account: T) {
  return {
    ...account,
    accessToken: null,
    refreshToken: null,
    idToken: null,
  };
}

/**
 * OAuth server for MCP clients (Claude). It is separate from NextAuth, which
 * keeps handling the web app: NextAuth can sign people in with Google, but it
 * cannot issue tokens to other applications.
 */
function createMcpAuth() {
  const resource = getMcpResource();
  const scopes = [
    "openid",
    "profile",
    "email",
    "offline_access",
    MCP_READ_SCOPE,
    MCP_MANAGE_SCOPE,
  ];

  return betterAuth({
    baseURL: getAppOrigin(),
    basePath: MCP_AUTH_BASE_PATH,
    secret: process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET,
    database: prismaAdapter(prisma, { provider: "postgresql" }),
    // NextAuth and the app already own names such as `User`
    user: { modelName: "mcpUser" },
    session: { modelName: "mcpSession" },
    account: { modelName: "mcpAccount" },
    verification: { modelName: "mcpVerification", storeInDatabase: true },
    advanced: { cookiePrefix: "plotify-mcp" },
    socialProviders: {
      google: {
        clientId: process.env.GOOGLE_CLIENT_ID!,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
        prompt: "select_account",
      },
    },
    databaseHooks: {
      user: {
        create: { before: async (user) => canUseMcp(user.email) },
      },
      account: {
        create: {
          before: async (account) => ({ data: withoutProviderTokens(account) }),
        },
        update: {
          before: async (account) => ({ data: withoutProviderTokens(account) }),
        },
      },
    },
    // The JWT plugin's token route is not part of the OAuth flow
    disabledPaths: ["/token"],
    plugins: [
      passwordSignIn({ canSignIn: canUseMcp }),
      jwt({ disableSettingJwtHeader: true }),
      mcp({
        loginPage: MCP_LOGIN_PATH,
        consentPage: MCP_CONSENT_PATH,
        resource,
        resources: [
          { identifier: resource, name: "Plotify", allowedScopes: scopes },
        ],
        // Without this, scopes added later never reach the stored resource
        resourceSeedMode: "merge",
        scopes,
      }),
      cimd({
        fetchClientMetadataResource,
        metadataProfile: "mcp-2026-07-28",
        isMetadataDocumentUrlAllowed: isAllowedClientMetadataUrl,
      }),
    ],
  });
}

let instance: ReturnType<typeof createMcpAuth> | undefined;

/**
 * Created on first use: Better Auth writes its resource to the database when
 * it starts, which must not happen while Next.js loads routes at build time.
 */
export function getMcpAuth() {
  instance ??= createMcpAuth();
  return instance;
}
