import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/database/contributions", () => ({
  getContributionWithLot: vi.fn(),
  markReceiptSent: vi.fn(),
}));
vi.mock("@/lib/services/email-service", () => ({
  isEmailConfigured: vi.fn(),
  sendEmail: vi.fn(),
}));

import {
  getContributionWithLot,
  markReceiptSent,
} from "@/lib/database/contributions";
import { isEmailConfigured, sendEmail } from "@/lib/services/email-service";
import { emailReceipt } from "./receipt-email-service";

const contribution = {
  id: 7,
  lotId: "lot-1",
  type: "maintenance",
  amount: 180000,
  date: "2026-12-20",
  description: "",
  approvalStatus: "pending",
  payerDocType: "CC",
  payerDocNumber: "8060571",
  payerName: "Ana Ruiz",
  payerEmail: "ana@example.com",
  paymentMethod: "transfer",
  thirdPartyReceiptNumber: "RT-2026-007",
  thirdPartyReceiptStatus: "registered",
  lot: { id: "lot-1", lotNumber: "20", owner: "Owner" },
};

const withContribution = (overrides = {}) =>
  vi
    .mocked(getContributionWithLot)
    .mockResolvedValue({ ...contribution, ...overrides } as never);

describe("emailReceipt", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(isEmailConfigured).mockReturnValue(true);
    withContribution();
  });

  it("emails the PDF to the payer and marks the receipt as sent", async () => {
    expect(await emailReceipt(7)).toBe("sent");
    const email = vi.mocked(sendEmail).mock.calls[0][0];
    expect(email.to).toBe("ana@example.com");
    expect(email.subject).toContain("RT-2026-007");
    expect(email.text).toContain("Ana Ruiz");
    expect(email.text).toContain("180.000");
    expect(email.attachments?.[0].filename).toBe("RT-2026-007.pdf");
    expect(email.attachments?.[0].content.subarray(0, 5).toString()).toBe(
      "%PDF-"
    );
    expect(markReceiptSent).toHaveBeenCalledWith(7);
  });

  it.each([
    ["the payer has no email", { payerEmail: null }],
    ["the receipt has no number", { thirdPartyReceiptNumber: null }],
    ["it was already sent", { thirdPartyReceiptStatus: "receipt_sent" }],
    ["it is already signed", { thirdPartyReceiptStatus: "signed" }],
  ])("sends nothing when %s", async (_, overrides) => {
    withContribution(overrides);
    expect(await emailReceipt(7)).toBe("skipped");
    expect(sendEmail).not.toHaveBeenCalled();
    expect(markReceiptSent).not.toHaveBeenCalled();
  });

  it("sends nothing without email settings", async () => {
    vi.mocked(isEmailConfigured).mockReturnValue(false);
    expect(await emailReceipt(7)).toBe("skipped");
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("reports a failed email and leaves the receipt as registered", async () => {
    vi.mocked(sendEmail).mockRejectedValue(new Error("rejected"));
    expect(await emailReceipt(7)).toBe("failed");
    expect(markReceiptSent).not.toHaveBeenCalled();
  });

  it("does not report a failure once the email went out", async () => {
    vi.mocked(markReceiptSent).mockRejectedValue(new Error("db down"));
    expect(await emailReceipt(7)).toBe("sent");
  });
});
