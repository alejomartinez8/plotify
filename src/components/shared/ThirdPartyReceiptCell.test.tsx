import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import ThirdPartyReceiptCell from "@/components/shared/ThirdPartyReceiptCell";
import { translations } from "@/lib/translations";
import { Contribution } from "@/types/contributions.types";

const contribution = {
  id: 1,
  thirdPartyReceiptNumber: "RT-2026-001",
  thirdPartyReceiptStatus: "registered",
} as unknown as Contribution;

describe("ThirdPartyReceiptCell", () => {
  it("shows the receipt number and its status", () => {
    render(<ThirdPartyReceiptCell contribution={contribution} />);

    expect(screen.getByText("RT-2026-001")).toBeInTheDocument();
    expect(
      screen.getByText(translations.thirdPartyReceipt.statuses.registered)
    ).toBeInTheDocument();
  });

  it("marks a contribution whose third party is pending", () => {
    render(
      <ThirdPartyReceiptCell
        contribution={{
          ...contribution,
          thirdPartyReceiptNumber: null,
          paymentMethod: "transfer",
        }}
      />
    );

    expect(
      screen.getByText(translations.thirdPartyReceipt.payerPending)
    ).toBeInTheDocument();
  });

  it("shows a dash when the contribution has no receipt", () => {
    render(
      <ThirdPartyReceiptCell
        contribution={{ ...contribution, thirdPartyReceiptNumber: null }}
      />
    );

    expect(screen.getByText("—")).toBeInTheDocument();
  });
});
