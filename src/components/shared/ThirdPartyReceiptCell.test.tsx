import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import ThirdPartyReceiptCell from "@/components/shared/ThirdPartyReceiptCell";
import { translations } from "@/lib/translations";
import { Contribution } from "@/types/contributions.types";

vi.mock("@/components/shared/ReceiptActions", () => ({
  default: () => <button>receipt-actions</button>,
}));

const contribution = {
  id: 1,
  thirdPartyReceiptNumber: "RT-2026-001",
  thirdPartyReceiptStatus: "registered",
} as unknown as Contribution;

describe("ThirdPartyReceiptCell", () => {
  it("shows the receipt number and its actions for admins", () => {
    render(<ThirdPartyReceiptCell contribution={contribution} isAdmin />);

    expect(screen.getByText("RT-2026-001")).toBeInTheDocument();
    expect(screen.getByText("receipt-actions")).toBeInTheDocument();
  });

  it("hides the actions from non-admins", () => {
    render(<ThirdPartyReceiptCell contribution={contribution} />);

    expect(screen.getByText("RT-2026-001")).toBeInTheDocument();
    expect(screen.queryByText("receipt-actions")).not.toBeInTheDocument();
  });

  it("marks a contribution whose third party is pending", () => {
    render(
      <ThirdPartyReceiptCell
        contribution={{
          ...contribution,
          thirdPartyReceiptNumber: null,
          paymentMethod: "transfer",
        }}
        isAdmin
      />
    );

    expect(
      screen.getByText(translations.thirdPartyReceipt.payerPending)
    ).toBeInTheDocument();
    expect(screen.queryByText("receipt-actions")).not.toBeInTheDocument();
  });

  it("shows a dash when the contribution has no receipt", () => {
    render(
      <ThirdPartyReceiptCell
        contribution={{ ...contribution, thirdPartyReceiptNumber: null }}
        isAdmin
      />
    );

    expect(screen.getByText("—")).toBeInTheDocument();
  });
});
