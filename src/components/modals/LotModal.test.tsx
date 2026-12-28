import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LotModal from "@/components/modals/LotModal";
import { Lot } from "@/types/lots.types";
import { updateLotAction } from "@/lib/actions/lot-actions";
import { translations } from "@/lib/translations";

vi.mock("@/lib/actions/lot-actions", () => ({
  createLotAction: vi.fn(),
  updateLotAction: vi.fn(),
}));

const t = translations.thirdPartyReceipt;

const lot: Lot = {
  id: "lot-1",
  lotNumber: "12",
  owner: "Ana",
  ownerEmail: null,
  whatsappPhone: null,
  initialWorksDebt: 0,
  stage: 2,
  maintenanceActiveFrom: null,
  payerDocType: "CC",
};

function renderModal() {
  const onClose = vi.fn();
  const onSuccess = vi.fn();
  render(<LotModal lot={lot} onClose={onClose} onSuccess={onSuccess} />);
  return { onClose, onSuccess };
}

describe("LotModal", () => {
  beforeEach(() => {
    vi.mocked(updateLotAction).mockReset();
  });

  it("keeps what the user typed when validation fails, and can be resubmitted", async () => {
    vi.mocked(updateLotAction)
      .mockResolvedValueOnce({
        success: false,
        message: translations.errors.missingFields,
        errors: { payerPhone: [t.errors.phoneInvalid] },
      })
      .mockResolvedValueOnce({ success: true, message: "ok" });
    const user = userEvent.setup();
    const { onClose, onSuccess } = renderModal();

    await user.type(screen.getByLabelText(t.docNumber), "1037654321");
    await user.type(screen.getByLabelText(t.payerName), "Luis Gómez");
    await user.type(screen.getByLabelText(t.phone), "123");
    const submit = screen.getByRole("button", {
      name: translations.actions.update,
    });
    await user.click(submit);

    expect(await screen.findByText(t.errors.phoneInvalid)).toBeInTheDocument();
    expect(screen.getByLabelText(t.docNumber)).toHaveValue("1037654321");
    expect(screen.getByLabelText(t.payerName)).toHaveValue("Luis Gómez");
    expect(screen.getByLabelText(t.phone)).toHaveValue("123");
    expect(onClose).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(t.phone), "4567");
    await user.click(submit);

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const resent = vi.mocked(updateLotAction).mock.calls[1][1];
    expect(resent.get("id")).toBe("lot-1");
    expect(resent.get("stage")).toBe("2");
    expect(resent.get("payerDocType")).toBe("CC");
    expect(resent.get("payerName")).toBe("Luis Gómez");
    expect(resent.get("payerPhone")).toBe("1234567");
    expect(onSuccess).toHaveBeenCalledWith(
      expect.objectContaining({ id: "lot-1", payerName: "Luis Gómez" }),
      true
    );
  });
});
