import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { useKeepFormValues } from "./useKeepFormValues";

function TestForm({ action }: { action: (formData: FormData) => void }) {
  const handleSubmit = useKeepFormValues(action);
  return (
    <form onSubmit={handleSubmit}>
      <input name="bankName" aria-label="bank" defaultValue="" />
      <button type="submit">save</button>
    </form>
  );
}

describe("useKeepFormValues", () => {
  it("sends the form data and keeps what the user typed", () => {
    const action = vi.fn();
    render(<TestForm action={action} />);
    const input = screen.getByLabelText("bank") as HTMLInputElement;

    fireEvent.change(input, { target: { value: "Bancolombia" } });
    fireEvent.click(screen.getByText("save"));

    expect(action).toHaveBeenCalledTimes(1);
    expect((action.mock.calls[0][0] as FormData).get("bankName")).toBe(
      "Bancolombia"
    );
    expect(input.value).toBe("Bancolombia");
  });
});
