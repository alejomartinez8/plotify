# Receipt emails

When a contribution gets its third-party receipt number (`RT-YYYY-NNN`),
Plotify emails the receipt PDF to the payer and moves the receipt to "sent".

- **When**: on creating a contribution with its third party, or on completing
  a third party that was pending. It does not wait for the Treasurer's
  approval, same as sharing it over WhatsApp.
- **Not sent**: payer without email, receipt already sent, or edits to
  contributions registered before receipts existed.
- **On failure**: the contribution stays saved, the admin sees a warning and
  the receipt stays "registered", so it can be shared by hand.
- The transfer proof stored in Drive is not attached.

## Setup

Set these variables in Vercel, **only for Production**, and redeploy. Without
`SMTP_USER` and `SMTP_PASSWORD` nothing is sent.

| Variable        | Value                                     |
| --------------- | ----------------------------------------- |
| `SMTP_HOST`     | `smtp.gmail.com` (default)                |
| `SMTP_PORT`     | `465` (default)                           |
| `SMTP_USER`     | Address that sends the emails             |
| `SMTP_PASSWORD` | Gmail app password, not the account's one |

Gmail [app passwords](https://support.google.com/accounts/answer/185833)
require 2-Step Verification on the sending account.
