# MCP Server (Claude connector)

Lets an admin operate Plotify from Claude. It lives in this app and uses the
same database.

> Status: sign-in only. The single tool, `whoami`, proves the connection works.

## How it works

- `POST /api/mcp` is the MCP server. It requires an access token.
- `/api/mcp-auth/*` is the OAuth server that issues those tokens (Better Auth,
  `src/lib/mcp/auth.ts`). NextAuth still handles the web app; it cannot issue
  tokens to other applications.
- `/mcp/login` and `/mcp/consent` are the pages an admin sees while connecting.
- Tables are prefixed with `mcp_` and are independent from `users`.

## Security rules

- Only the `admin` role can connect. The role is read on every request, so
  removing an admin takes effect immediately.
- Only Claude can register as a client (`ALLOWED_CLIENT_HOSTS` in
  `src/lib/mcp/config.ts`).
- Google tokens are not stored in the MCP tables.

## Setup

1. In Google Cloud Console, open the OAuth client the app already uses and add
   this authorized redirect URI:
   `https://<your-domain>/api/mcp-auth/callback/google`
2. Make sure `NEXTAUTH_URL` is set to the production URL. No new environment
   variables are needed.
3. Deploy. The migration only adds tables.
4. In Claude, add a custom connector with `https://<your-domain>/api/mcp`.
5. Ask Claude to run `whoami` from Plotify.

In Claude Code: `claude mcp add --transport http plotify https://<your-domain>/api/mcp`

## Dependencies

`better-auth` declares optional peers that expect a newer Vite. The `vite`
entry under `overrides` in `package.json` keeps the version Vitest uses.
