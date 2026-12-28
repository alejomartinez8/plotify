import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import OtherIncomeModal from "@/components/modals/OtherIncomeModal";
import {
  createOtherIncomeAction,
  OtherIncomeState,
} from "@/lib/actions/other-income-actions";
import { translations } from "@/lib/translations";

vi.mock("@/lib/actions/other-income-actions", () => ({
  createOtherIncomeAction: vi.fn(),
  updateOtherIncomeAction: vi.fn(),
}));

async function fillRequiredFields(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(translations.labels.amount), "100");
  await user.type(
    screen.getByLabelText(translations.labels.date),
    "2026-01-01"
  );
}

describe("OtherIncomeModal", () => {
  beforeEach(() => {
    vi.mocked(createOtherIncomeAction).mockReset();
    vi.mocked(createOtherIncomeAction).mockResolvedValue({
      message: "Created successfully.",
      success: true,
      errors: {},
    } satisfies OtherIncomeState);
  });

  it("only submits once when the save button is double-clicked", async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    render(<OtherIncomeModal onClose={vi.fn()} onSuccess={onSuccess} />);

    await fillRequiredFields(user);

    const submitButton = screen.getByRole("button", {
      name: translations.actions.save,
    });

    await user.dblClick(submitButton);

    await waitFor(() => {
      expect(createOtherIncomeAction).toHaveBeenCalledTimes(1);
    });
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it("shows the processing state while the submission is in flight", async () => {
    let resolveAction: (value: OtherIncomeState) => void;
    vi.mocked(createOtherIncomeAction).mockReturnValue(
      new Promise((resolve) => {
        resolveAction = resolve;
      })
    );

    const user = userEvent.setup();
    render(<OtherIncomeModal onClose={vi.fn()} onSuccess={vi.fn()} />);

    await fillRequiredFields(user);

    await user.click(
      screen.getByRole("button", { name: translations.actions.save })
    );

    expect(
      await screen.findByRole("button", {
        name: translations.status.processing,
      })
    ).toBeDisabled();

    resolveAction!({
      message: "Created successfully.",
      success: true,
      errors: {},
    });
  });

  it("stays open with the error and the typed data when it is not saved", async () => {
    vi.mocked(createOtherIncomeAction).mockResolvedValueOnce({
      message: translations.errors.database,
      success: false,
    });
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    render(<OtherIncomeModal onClose={vi.fn()} onSuccess={onSuccess} />);

    await fillRequiredFields(user);
    await user.click(
      screen.getByRole("button", { name: translations.actions.save })
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      translations.errors.database
    );
    expect(onSuccess).not.toHaveBeenCalled();
    expect(screen.getByLabelText(translations.labels.amount)).toHaveValue(100);
  });
});
