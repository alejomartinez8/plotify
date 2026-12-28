import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  SortableTableHead,
  Table,
  TableHeader,
  TableRow,
} from "@/components/ui/Table";

function renderHead(
  props: Partial<React.ComponentProps<typeof SortableTableHead>> = {}
) {
  const onSort = vi.fn();
  render(
    <Table>
      <TableHeader>
        <TableRow>
          <SortableTableHead onSort={onSort} {...props}>
            Amount
          </SortableTableHead>
        </TableRow>
      </TableHeader>
    </Table>
  );
  return { onSort, head: screen.getByRole("columnheader") };
}

describe("SortableTableHead", () => {
  it("calls onSort when clicked", async () => {
    const { onSort, head } = renderHead();
    await userEvent.click(head);
    expect(onSort).toHaveBeenCalledOnce();
  });

  it("shows the direction only on the sorted column", () => {
    const { head } = renderHead();
    expect(head).not.toHaveAttribute("aria-sort");
    expect(head.querySelector("svg")).toBeNull();
  });

  it.each([
    ["asc", "ascending"],
    ["desc", "descending"],
  ] as const)("announces the %s direction", (sorted, expected) => {
    const { head } = renderHead({ sorted });
    expect(head).toHaveAttribute("aria-sort", expected);
    expect(head.querySelector("svg")).not.toBeNull();
  });

  it("shows the detail under the label", () => {
    renderHead({ detail: "3/5" });
    expect(screen.getByText("3/5")).toBeInTheDocument();
  });
});
