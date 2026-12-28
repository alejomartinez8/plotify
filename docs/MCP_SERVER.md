# MCP Server (Claude connector)

Lets an admin operate Plotify from Claude, and the Treasurer query it. It lives in this app and uses the
same database.

> Status: sign-in, read tools, and registration of contributions and expenses.

## How it works

- `POST /api/mcp` is the MCP server. It requires an access token.
- `/api/mcp-auth/*` is the OAuth server that issues those tokens (Better Auth,
  `src/lib/mcp/auth.ts`). NextAuth still handles the web app; it cannot issue
  tokens to other applications.
- `/mcp/login` and `/mcp/consent` are the pages people see while connecting.
- Tables are prefixed with `mcp_` and are independent from `users`.

## Tools

Read-only:

| Tool | Returns |
| --- | --- |
| `whoami` | Connected account and role |
| `search_lots` | Lots by number or owner, with their debt |
| `get_lot_statement` | Debt, quotas and payments of a lot |
| `get_fund_balances` | Income, expenses and balance per fund |
| `list_pending` | Records the Treasurer has not approved |
| `list_missing_files` | Records without a receipt file |
| `list_possible_duplicates` | Contributions and expenses that may be repeated |
| `list_receiving_accounts` | Active receiving accounts (admins only) |
| `whatsapp_report` | Same text as the WhatsApp buttons |

- Queries live in `src/lib/mcp/queries.ts`. They do not use the `src/lib/database`
  readers, which return zeros or empty lists when the database fails: Claude
  must get an error instead of a false balance.
- Payer identity documents are never returned in full.

Registration, in two steps:

| Tool | Does |
| --- | --- |
| `prepare_contribution`, `prepare_expense` | Validate and return a summary, errors, possible duplicates and a `confirmationToken`. Save nothing |
| `create_contribution`, `create_expense` | Save the confirmed data as `pending` |

- The token signs the exact data shown, for that person and tool. If anything
  changes, `create_*` refuses and the record must be prepared again.
- The token is stored, unique, in `mcp_audit_log` in the same transaction as the
  record, so a retry returns the first record instead of creating another.
- A possible duplicate (same payment reference, or same lot, amount and date;
  for expenses, same amount and date) is rejected unless `allowDuplicate` is set.
- `payerPending` saves a contribution without its third party or receipt number,
  to be completed in the web app. It must be asked for: missing payer data is an
  error otherwise.

Third party of a lot, in the same two steps:

| Tool | Does |
| --- | --- |
| `prepare_lot_payer` | Shows what would change on the lot. Saves nothing |
| `update_lot_payer` | Saves the confirmed change |

- Omitted fields keep their value, and nothing can be cleared from Claude.
- The token also covers the previous values: if the lot changed in between, it
  refuses.
- Existing contributions and receipts do not change.

Receipt file and number, for records that already exist:

| Tool | Does |
| --- | --- |
| `attach_receipt_file` | Links a Drive file to a contribution or expense that has none |
| `set_receipt_number` | Saves the number printed on the receipt if the record has none |

- Claude does not send attachments to custom connectors, so it uploads the file
  with its own Google Drive connector and passes the file ID here.
- Plotify only has the `drive.file` scope: it can link that file but not delete
  it. Removing it in the web app clears the link and leaves the file in Drive.
- Claude does not change who can see the file: it inherits the access of the
  shared folder it is uploaded to.
- `create_contribution` stores that number in both `paymentReference`, printed on
  the DIAN receipt, and `receiptNumber`, shown in the tables. `set_receipt_number`
  only fills in `receiptNumber`, so issued receipts do not change.

In all of them:

- `mcp_audit_log` keeps who made each change, never payer data.
- Approving, deleting, and changing values a contribution or expense already has
  are only possible in the web app.

## Sign-in

`/mcp/login` accepts Google or the web app's email and password. The password
is checked by `src/lib/mcp/password-sign-in.ts` against `password_credentials`,
so there is only one password per person. Better Auth's own email and password
login is not used.

## Security rules

- Admins can use every tool. The Treasurer can only use the read-only ones;
  the rest do not exist for that role, and approving is only possible in the web
  app. Lot owners cannot connect.
- The role is read on every request, so removing or changing it takes effect
  immediately.
- `plotify:read` grants queries and `plotify:manage` also grants registration.
  Claude asks for both, and the consent page grants the Treasurer only the first.
  Registering needs the admin role and `plotify:manage`. A Treasurer who becomes
  an admin has to connect again to register.
- Only Claude can register as a client (`ALLOWED_CLIENT_HOSTS` in
  `src/lib/mcp/config.ts`).
- Google tokens are not stored in the MCP tables.
- Changing a password disconnects Claude; it has to be connected again.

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
