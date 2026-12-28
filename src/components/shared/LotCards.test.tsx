import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LotCards from "@/components/shared/LotCards";
import { Lot } from "@/types/lots.types";
import { SimpleLotBalance } from "@/types/quotas.types";
import { translations } from "@/lib/translations";

vi.mock("@/lib/actions/lot-actions", () => ({
  deleteLotAction: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

function makeLot(overrides: Partial<Lot>): Lot {
  return {
    id: overrides.id ?? "1",
    lotNumber: overrides.lotNumber ?? "101",
    owner: overrides.owner ?? "Owner",
    ownerEmail: null,
    whatsappPhone: null,
    initialWorksDebt: 0,
    stage: 1,
    maintenanceActiveFrom: null,
    ...overrides,
  };
}

const lots: Lot[] = [
  makeLot({ id: "1", lotNumber: "101", owner: "Ana", stage: 1 }),
  makeLot({ id: "2", lotNumber: "102", owner: "Beto", stage: 2 }),
];

const lotBalances: SimpleLotBalance[] = [
  {
    lotId: "1",
    lotNumber: "101",
    owner: "Ana",
    totalContributions: 0,
    totalQuotas: 0,
    initialWorksDebt: 0,
    outstandingBalance: 50000,
    debtByCategory: { maintenance: 50000, works: 0, others: 0 },
    status: "overdue",
  },
  {
    lotId: "2",
    lotNumber: "102",
    owner: "Beto",
    totalContributions: 0,
    totalQuotas: 0,
    initialWorksDebt: 0,
    outstandingBalance: 0,
    debtByCategory: { maintenance: 0, works: 0, others: 0 },
    status: "current",
  },
];

function renderLotCards(isAdmin = false) {
  return render(
    <LotCards
      lots={lots}
      contributions={[]}
      lotBalances={lotBalances}
      isAdmin={isAdmin}
    />
  );
}

describe("LotCards", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("shows the cards view by default on a mobile-width viewport", () => {
    renderLotCards();

    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("shows the list (table) view by default on a desktop-width viewport", () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockReturnValue({ matches: true });

    renderLotCards();

    expect(screen.getByRole("table")).toBeInTheDocument();

    window.matchMedia = originalMatchMedia;
  });

  it("switches to the list view and back through the toggle buttons", async () => {
    const user = userEvent.setup();
    renderLotCards();

    await user.click(screen.getByTitle(translations.labels.viewAsList));
    expect(screen.getByRole("table")).toBeInTheDocument();

    await user.click(screen.getByTitle(translations.labels.viewAsCards));
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("remembers the view mode across remounts via localStorage", async () => {
    const user = userEvent.setup();
    const { unmount } = renderLotCards();

    await user.click(screen.getByTitle(translations.labels.viewAsList));
    expect(screen.getByRole("table")).toBeInTheDocument();
    unmount();

    renderLotCards();
    expect(screen.getByRole("table")).toBeInTheDocument();
  });

  it("sorts rows by lot when the column header is clicked, toggling direction", async () => {
    const user = userEvent.setup();
    renderLotCards();
    await user.click(screen.getByTitle(translations.labels.viewAsList));

    const rowsAsc = screen.getAllByRole("row").slice(1);
    expect(rowsAsc[0]).toHaveTextContent("Ana");
    expect(rowsAsc[1]).toHaveTextContent("Beto");

    await user.click(
      screen.getByText(
        `${translations.labels.lot} / ${translations.labels.owner}`
      )
    );

    const rowsDesc = screen.getAllByRole("row").slice(1);
    expect(rowsDesc[0]).toHaveTextContent("Beto");
    expect(rowsDesc[1]).toHaveTextContent("Ana");
  });

  it("shows the admin-only new lot button only for admins", () => {
    const { unmount } = renderLotCards(false);
    expect(
      screen.queryByRole("button", {
        name: `${translations.actions.new} ${translations.labels.lot}`,
      })
    ).not.toBeInTheDocument();
    unmount();

    renderLotCards(true);
    expect(
      screen.getByRole("button", {
        name: `${translations.actions.new} ${translations.labels.lot}`,
      })
    ).toBeInTheDocument();
  });

  describe("pending third party", () => {
    const payer = {
      payerDocType: "CC",
      payerDocNumber: "8060571",
      payerName: "Ana",
      payerAddress: "Calle 1",
      payerMunicipality: "Guarne",
    };
    const label = translations.thirdPartyReceipt.payerPending;

    function renderWithPayers(isAdmin: boolean) {
      return render(
        <LotCards
          lots={[{ ...lots[0], ...payer }, lots[1]]}
          contributions={[]}
          lotBalances={lotBalances}
          isAdmin={isAdmin}
        />
      );
    }

    it("marks only the lots without a third party, in both views", async () => {
      const user = userEvent.setup();
      renderWithPayers(true);

      expect(screen.getByRole("img", { name: label }).closest("a")).toBe(
        screen.getByText("Beto").closest("a")
      );

      await user.click(screen.getByTitle(translations.labels.viewAsList));
      expect(
        screen.getByRole("img", { name: label }).closest("tr")
      ).toHaveTextContent("Beto");
    });

    it("hides the mark from non-admins", async () => {
      const user = userEvent.setup();
      renderWithPayers(false);
      expect(screen.queryByRole("img", { name: label })).toBeNull();

      await user.click(screen.getByTitle(translations.labels.viewAsList));
      expect(screen.queryByRole("img", { name: label })).toBeNull();
    });
  });

  it("shows the empty state when there are no lots", () => {
    render(
      <LotCards lots={[]} contributions={[]} lotBalances={[]} isAdmin={false} />
    );

    expect(screen.getByText(translations.messages.noLots)).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});
