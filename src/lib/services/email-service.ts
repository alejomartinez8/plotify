import nodemailer from "nodemailer";

export interface EmailMessage {
  to: string;
  fromName: string;
  subject: string;
  text: string;
  attachments?: { filename: string; content: Buffer; contentType: string }[];
}

const TIMEOUT_MS = 10_000;

/** Without credentials (local, previews) no email is ever sent. */
export function isEmailConfigured(): boolean {
  return !!process.env.SMTP_USER && !!process.env.SMTP_PASSWORD;
}

/** Sends one email from the SMTP account. Throws when it is not accepted. */
export async function sendEmail({
  fromName,
  ...message
}: EmailMessage): Promise<void> {
  const user = process.env.SMTP_USER!;
  const port = Number(process.env.SMTP_PORT) || 465;
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port,
    // 465 is TLS from the start; any other port must upgrade with STARTTLS
    secure: port === 465,
    requireTLS: port !== 465,
    auth: { user, pass: process.env.SMTP_PASSWORD },
    connectionTimeout: TIMEOUT_MS,
    greetingTimeout: TIMEOUT_MS,
    socketTimeout: TIMEOUT_MS,
  });
  try {
    await transport.sendMail({
      ...message,
      from: { name: fromName, address: user },
    });
  } finally {
    transport.close();
  }
}
