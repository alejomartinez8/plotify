import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sendMail = vi.fn();
const close = vi.fn();
const createTransport = vi.fn((..._args: unknown[]) => ({ sendMail, close }));
vi.mock("nodemailer", () => ({
  default: {
    createTransport: (...args: unknown[]) => createTransport(...args),
  },
}));

import { isEmailConfigured, sendEmail } from "./email-service";

const message = {
  to: "ana@example.com",
  fromName: "Community",
  subject: "Subject",
  text: "Body",
};

describe("email service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("SMTP_HOST", "");
    vi.stubEnv("SMTP_PORT", "");
    vi.stubEnv("SMTP_USER", "sender@example.com");
    vi.stubEnv("SMTP_PASSWORD", "secret");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("needs both the user and the password", () => {
    expect(isEmailConfigured()).toBe(true);
    vi.stubEnv("SMTP_PASSWORD", "");
    expect(isEmailConfigured()).toBe(false);
  });

  it("sends from the SMTP account, over TLS to Gmail by default", async () => {
    await sendEmail(message);
    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: { user: "sender@example.com", pass: "secret" },
      })
    );
    expect(sendMail).toHaveBeenCalledWith({
      to: "ana@example.com",
      subject: "Subject",
      text: "Body",
      from: { name: "Community", address: "sender@example.com" },
    });
  });

  it("requires STARTTLS on other ports", async () => {
    vi.stubEnv("SMTP_PORT", "587");
    await sendEmail(message);
    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({ port: 587, secure: false, requireTLS: true })
    );
  });

  it("closes the connection and throws when the server rejects", async () => {
    sendMail.mockRejectedValueOnce(new Error("rejected"));
    await expect(sendEmail(message)).rejects.toThrow("rejected");
    expect(close).toHaveBeenCalled();
  });
});
