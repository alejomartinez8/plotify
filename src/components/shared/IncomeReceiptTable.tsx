"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { Contribution } from "@/types/contributions.types";
import { ContributionCoverage } from "@/lib/contribution-coverage";
import { Lot } from "@/types/lots.types";
import { translations } from "@/lib/translations";
import { formatCurrency, formatDateForDisplay } from "@/lib/utils";
import ApprovalStatusBadge from "@/components/shared/ApprovalStatusBadge";
import ContributionDescriptionCell from "@/components/shared/ContributionDescriptionCell";
import ContributionRowMenu from "@/components/shared/ContributionRowMenu";
import SupportCell from "@/components/shared/SupportCell";
import ThirdPartyReceiptCell from "@/components/shared/ThirdPartyReceiptCell";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableFrame,
  TableHead,
  TableHeader,
  TableRow,
  SortableTableHead,
  StickyTableCell,
  StickyTableHead,
} from "@/components/ui/Table";

export type IncomeType = "all" | "maintenance" | "works" | "others";

interface IncomeReceiptTableProps {
  contributions: Contribution[];
  lots: Lot[];
  incomeFilter: IncomeType;
  /** Quotas covered by each contribution, by contribution id */
  coverage?: ContributionCoverage;
  isAdmin?: boolean;
  isTreasurer?: boolean;
  onEdit?: (contribution: Contribution) => void;
  onDelete?: (contribution: Contribution) => void;
  onApprove?: (contribution: Contribution) => void;
  onUnapprove?: (contribution: Contribution) => void;
  onViewHistory?: (contribution: Contribution) => void;
}

type SortField = "date" | "lotId" | "description" | "amount" | "receiptNumber";
type SortDirection = "asc" | "desc";

export default function IncomeReceiptTable({
  contributions,
  lots,
  incomeFilter,
  coverage,
  isAdmin = false,
  isTreasurer = false,
  onEdit,
  onDelete,
  onApprove,
  onUnapprove,
  onViewHistory,
}: IncomeReceiptTableProps) {
  const showActionsColumn = isAdmin || isTreasurer;
  const [sortField, setSortField] = useState<SortField>("date");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  // Helper function to get lot info
  const getLotInfo = useMemo(() => {
    return (lotId: string | number): Lot | undefined => {
      return lots.find((lot) => lot.id === lotId.toString());
    };
  }, [lots]);

  // Filter contributions based on filters
  const filteredContributions = useMemo(() => {
    let filtered = contributions;

    // Filter by income type
    if (incomeFilter !== "all") {
      filtered = filtered.filter(
        (contribution) => contribution.type === incomeFilter
      );
    }

    return filtered;
  }, [contributions, incomeFilter]);

  // Sort contributions
  const sortedContributions = useMemo(() => {
    return [...filteredContributions].sort((a, b) => {
      let aValue: string | number | Date;
      let bValue: string | number | Date;

      switch (sortField) {
        case "date":
          aValue = new Date(a.date);
          bValue = new Date(b.date);
          break;
        case "lotId":
          const lotA = getLotInfo(a.lotId);
          const lotB = getLotInfo(b.lotId);
          aValue = lotA
            ? `${lotA.lotNumber} - ${lotA.owner}`
            : a.lotId.toString();
          bValue = lotB
            ? `${lotB.lotNumber} - ${lotB.owner}`
            : b.lotId.toString();
          break;
        case "description":
          aValue = `${a.type} ${a.description}`;
          bValue = `${b.type} ${b.description}`;
          break;
        case "amount":
          aValue = a.amount;
          bValue = b.amount;
          break;
        case "receiptNumber":
          aValue = a.receiptNumber || "";
          bValue = b.receiptNumber || "";
          break;
        default:
          aValue = new Date(a.date);
          bValue = new Date(b.date);
      }

      if (aValue instanceof Date && bValue instanceof Date) {
        return sortDirection === "asc"
          ? aValue.getTime() - bValue.getTime()
          : bValue.getTime() - aValue.getTime();
      }

      if (typeof aValue === "string" && typeof bValue === "string") {
        const comparison = aValue.localeCompare(bValue, undefined, {
          numeric: true,
        });
        return sortDirection === "asc" ? comparison : -comparison;
      }

      if (typeof aValue === "number" && typeof bValue === "number") {
        return sortDirection === "asc" ? aValue - bValue : bValue - aValue;
      }

      return 0;
    });
  }, [filteredContributions, sortField, sortDirection, getLotInfo]);

  // Calculate totals for the table footer
  const tableTotals = useMemo(() => {
    const maintenanceTotal = sortedContributions
      .filter((contribution) => contribution.type === "maintenance")
      .reduce((sum, contribution) => sum + contribution.amount, 0);
    const worksTotal = sortedContributions
      .filter((contribution) => contribution.type === "works")
      .reduce((sum, contribution) => sum + contribution.amount, 0);
    const othersTotal = sortedContributions
      .filter((contribution) => contribution.type === "others")
      .reduce((sum, contribution) => sum + contribution.amount, 0);

    return {
      maintenanceTotal,
      worksTotal,
      othersTotal,
      total: maintenanceTotal + worksTotal + othersTotal,
    };
  }, [sortedContributions]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection(field === "date" ? "desc" : "asc"); // Default to desc for dates, asc for others
    }
  };

  return (
    <div className="space-y-6">
      {/* Income Receipt Table */}
      <TableFrame>
        <Table>
          <TableHeader>
            <TableRow>
              <SortableTableHead
                sorted={sortField === "date" && sortDirection}
                onSort={() => handleSort("date")}
              >
                {translations.labels.date}
              </SortableTableHead>
              <SortableTableHead
                sorted={sortField === "lotId" && sortDirection}
                onSort={() => handleSort("lotId")}
              >
                {translations.labels.lot}
              </SortableTableHead>
              <SortableTableHead
                sorted={sortField === "description" && sortDirection}
                onSort={() => handleSort("description")}
              >
                {translations.labels.description}
              </SortableTableHead>
              <SortableTableHead
                align="right"
                sorted={sortField === "amount" && sortDirection}
                onSort={() => handleSort("amount")}
              >
                {translations.labels.amount}
              </SortableTableHead>
              <SortableTableHead
                sorted={sortField === "receiptNumber" && sortDirection}
                onSort={() => handleSort("receiptNumber")}
                detail={
                  sortedContributions.length > 0 &&
                  `${sortedContributions.filter((c) => c.receiptFileUrl || c.receiptNumber).length}/${sortedContributions.length}`
                }
              >
                {translations.labels.support}
              </SortableTableHead>
              <TableHead>{translations.labels.thirdPartyReceipt}</TableHead>
              <TableHead>{translations.labels.reconciliation}</TableHead>
              {showActionsColumn && (
                <StickyTableHead>
                  <span className="sr-only">{translations.labels.actions}</span>
                </StickyTableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedContributions.map((contribution) => {
              const lotInfo = getLotInfo(contribution.lotId);
              return (
                <TableRow key={contribution.id}>
                  <TableCell>
                    <div className="font-medium">
                      {formatDateForDisplay(contribution.date)}
                    </div>
                  </TableCell>
                  <TableCell>
                    {lotInfo ? (
                      <Link
                        href={`/income/${contribution.lotId}`}
                        className="text-primary hover:text-primary/80 font-medium transition-colors hover:underline"
                      >
                        {`${lotInfo.lotNumber} - ${lotInfo.owner}`}
                      </Link>
                    ) : (
                      <div className="font-medium">{contribution.lotId}</div>
                    )}
                  </TableCell>
                  <TableCell>
                    <ContributionDescriptionCell
                      contribution={contribution}
                      coverage={coverage?.[contribution.id]}
                    />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="font-semibold text-emerald-600">
                      {formatCurrency(contribution.amount)}
                    </div>
                  </TableCell>
                  <TableCell>
                    <SupportCell contribution={contribution} />
                  </TableCell>
                  <TableCell>
                    <ThirdPartyReceiptCell contribution={contribution} />
                  </TableCell>
                  <TableCell>
                    <ApprovalStatusBadge
                      iconOnly
                      status={contribution.approvalStatus}
                    />
                  </TableCell>
                  {showActionsColumn && (
                    <StickyTableCell>
                      <ContributionRowMenu
                        contribution={contribution}
                        lotNumber={lotInfo?.lotNumber}
                        isAdmin={isAdmin}
                        onViewHistory={() => onViewHistory?.(contribution)}
                        onApprove={
                          isTreasurer &&
                          contribution.approvalStatus !== "approved"
                            ? () => onApprove?.(contribution)
                            : undefined
                        }
                        onUnapprove={
                          isTreasurer &&
                          contribution.approvalStatus === "approved"
                            ? () => onUnapprove?.(contribution)
                            : undefined
                        }
                        onEdit={
                          isAdmin ? () => onEdit?.(contribution) : undefined
                        }
                        onDelete={
                          isAdmin && contribution.approvalStatus !== "approved"
                            ? () => onDelete?.(contribution)
                            : undefined
                        }
                      />
                    </StickyTableCell>
                  )}
                </TableRow>
              );
            })}
            {sortedContributions.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={showActionsColumn ? 8 : 7}
                  className="py-12 text-center"
                >
                  <div className="flex flex-col items-center gap-3">
                    <div className="bg-muted/30 flex h-16 w-16 items-center justify-center rounded-full">
                      <span className="text-muted-foreground text-2xl">💰</span>
                    </div>
                    <p className="text-muted-foreground font-medium">
                      No hay ingresos para mostrar
                    </p>
                    {incomeFilter !== "all" && (
                      <p className="text-muted-foreground text-sm">
                        Intenta cambiar el filtro de tipo de ingreso
                      </p>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
          {sortedContributions.length > 0 && (
            <TableFooter>
              <TableRow>
                <TableCell className="font-semibold" colSpan={3}>
                  {translations.labels.total || "TOTAL GENERAL"}
                </TableCell>
                <TableCell className="text-right">
                  <div className="font-bold text-emerald-600">
                    {formatCurrency(tableTotals.total)}
                  </div>
                </TableCell>
                <TableCell colSpan={showActionsColumn ? 4 : 3} />
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </TableFrame>
    </div>
  );
}
