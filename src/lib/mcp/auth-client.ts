"use client";

import { createAuthClient } from "better-auth/react";
import { oauthProviderClient } from "@better-auth/oauth-provider/client";
import { MCP_AUTH_BASE_PATH } from "./config";

export const mcpAuthClient = createAuthClient({
  basePath: MCP_AUTH_BASE_PATH,
  plugins: [oauthProviderClient()],
});
