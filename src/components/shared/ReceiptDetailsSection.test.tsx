import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import ReceiptDetailsSection from "@/components/shared/ReceiptDetailsSection";
import { translations } from "@/lib/translations";
import { Contribution } from "@/types/contributions.types";

vi.mock("@/lib/actions/receiving-account-actions", () => ({
  getReceivingAccountsAction: vi.fn().mockResolvedValue([
    {
      id: "acc-1",
      bankName: "Bancolombia",
      accountType: "savings",
      accountLast4: "4321",
      holderName: null,
      active: true,
    },
    {
      id: "acc-2",
      bankName: "Davivienda",
      accountType: "checking",
      accountLast4: "9999",
      holderName: null,
      active: true,
    },
    {
      id: "acc-old",
      bankName: "Banco Viejo",
      accountType: "savings",
      accountLast4: "0000",
      holderName: null,
      active: false,
    },
  ]),
}));

const t = translations.thirdPartyReceipt;

function renderInForm(defaults?: Partial<Contribution>) {
  return render(
    <form>
      <ReceiptDetailsSection defaults={defaults as Contribution} />
    </form>
  );
}

/** Account ids offered by the hidden native select Radix renders in forms. */
async function accountOptionValues(container: HTMLElement) {
  let values: string[] = [];
  await waitFor(() => {
    values = Array.from(
      container.querySelectorAll<HTMLOptionElement>(
        'select[name="receivingAccountId"] option'
      )
    )
      .map((option) => option.value)
      .filter(Boolean);
    expect(values.length).toBeGreaterThan(0);
  });
  return values;
}

describe("ReceiptDetailsSection", () => {
  it("lists only active accounts for a new contribution", async () => {
    const { container } = renderInForm();

    expect(await accountOptionValues(container)).toEqual(["acc-1", "acc-2"]);
  });

  it("keeps the deactivated account the contribution already uses", async () => {
    const { container } = renderInForm({ receivingAccountId: "acc-old" });

    expect(await accountOptionValues(container)).toEqual([
      "acc-1",
      "acc-2",
      "acc-old",
    ]);
    expect(screen.getByLabelText(t.receivingAccount)).toHaveTextContent(
      "Banco Viejo"
    );
  });

  it("hides the account selector for cash payments", () => {
    renderInForm({ paymentMethod: "cash" });

    expect(screen.queryByLabelText(t.receivingAccount)).toBeNull();
  });
});
