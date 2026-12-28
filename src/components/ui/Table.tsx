"use client";

import * as React from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

import { cn } from "@/lib/utils";

/** Rounded border around every table of the app. */
function TableFrame({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="table-frame"
      className={cn("bg-card overflow-hidden rounded-md border", className)}
      {...props}
    />
  );
}

function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <div
      data-slot="table-container"
      className="relative w-full overflow-x-auto"
    >
      <table
        data-slot="table"
        className={cn("w-full caption-bottom text-sm", className)}
        {...props}
      />
    </div>
  );
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn("[&_tr]:bg-muted/50 [&_tr]:border-b", className)}
      {...props}
    />
  );
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  );
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        "bg-muted/50 border-t font-medium [&>tr]:last:border-b-0",
        className
      )}
      {...props}
    />
  );
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "group/row hover:bg-muted/50 data-[state=selected]:bg-muted border-b transition-colors",
        className
      )}
      {...props}
    />
  );
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "text-foreground h-10 px-2 text-left align-middle font-medium [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]",
        className
      )}
      {...props}
    />
  );
}

interface SortableTableHeadProps extends React.ComponentProps<"th"> {
  /** Current direction when the table is sorted by this column. */
  sorted?: "asc" | "desc" | false;
  align?: "left" | "right";
  onSort: () => void;
  /** Secondary line under the label. */
  detail?: React.ReactNode;
}

function SortableTableHead({
  sorted = false,
  align = "left",
  onSort,
  detail,
  className,
  children,
  ...props
}: SortableTableHeadProps) {
  const Icon = sorted === "asc" ? ChevronUp : ChevronDown;
  return (
    <TableHead
      aria-sort={
        sorted ? (sorted === "asc" ? "ascending" : "descending") : undefined
      }
      className={cn(
        "hover:bg-muted/70 cursor-pointer transition-colors select-none",
        align === "right" && "text-right",
        className
      )}
      onClick={onSort}
      {...props}
    >
      <div
        className={cn("flex items-center", align === "right" && "justify-end")}
      >
        {children}
        {sorted && <Icon className="ml-1 h-3.5 w-3.5" />}
      </div>
      {detail && (
        <div className="text-muted-foreground text-xs font-normal">
          {detail}
        </div>
      )}
    </TableHead>
  );
}

/**
 * Header of a column that stays visible while the table scrolls sideways.
 * Its background is `bg-muted/50` over the card, but opaque.
 */
function StickyTableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <TableHead
      className={cn(
        "sticky right-0 bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]",
        className
      )}
      {...props}
    />
  );
}

/** Cell of a sticky column. It follows the background of its row. */
function StickyTableCell({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <TableCell
      className={cn(
        "bg-card sticky right-0 text-center transition-colors group-hover/row:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]",
        className
      )}
      {...props}
    />
  );
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "p-2 align-middle [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]",
        className
      )}
      {...props}
    />
  );
}

function TableCaption({
  className,
  ...props
}: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("text-muted-foreground mt-4 text-sm", className)}
      {...props}
    />
  );
}

export {
  TableFrame,
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  SortableTableHead,
  StickyTableHead,
  StickyTableCell,
  TableRow,
  TableCell,
  TableCaption,
};
