"use client";

import { createAuthClient } from "better-auth/react";
import { oauthProviderClient } from "@better-auth/oauth-provider/client";
import { MCP_AUTH_BASE_PATH, PASSWORD_SIGN_IN_PATH } from "./config";

export const mcpAuthClient = createAuthClient({
  basePath: MCP_AUTH_BASE_PATH,
  plugins: [oauthProviderClient()],
});

/**
 * Signs in with the Plotify password. On success the server answers with the
 * next step of the connection and the client follows it.
 */
export function signInWithPassword(email: string, password: string) {
  return mcpAuthClient.$fetch(PASSWORD_SIGN_IN_PATH, {
    method: "POST",
    body: { email, password },
  });
}
