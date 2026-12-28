"use client";

import { useState, useMemo } from "react";
import { Edit, Trash2 } from "lucide-react";
import { QuotaConfig } from "@/lib/database/quotas";
import { translations } from "@/lib/translations";
import { formatCurrency, formatDateForDisplay } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import TypeBadge from "@/components/shared/TypeBadge";
import { ContributionType } from "@/types/contributions.types";
import { Button } from "@/components/ui/Button";
import {
  Table,
  TableBody,
  TableCell,
  TableFrame,
  TableHead,
  TableHeader,
  TableRow,
  SortableTableHead,
} from "@/components/ui/Table";

interface QuotaTableProps {
  quotaConfigs: QuotaConfig[];
  onEdit: (quota: QuotaConfig) => void;
  onDelete: (quota: QuotaConfig) => void;
  isAdmin: boolean;
}

type SortField = "quotaType" | "amount" | "description" | "dueDate";
type SortDirection = "asc" | "desc";

export default function QuotaTable({
  quotaConfigs,
  onEdit,
  onDelete,
  isAdmin,
}: QuotaTableProps) {
  const [sortField, setSortField] = useState<SortField>("dueDate");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");

  // Sort quotas
  const sortedQuotas = useMemo(() => {
    return [...quotaConfigs].sort((a, b) => {
      let aValue: string | number;
      let bValue: string | number;

      switch (sortField) {
        case "quotaType":
          aValue = a.quotaType;
          bValue = b.quotaType;
          break;
        case "amount":
          aValue = a.amount;
          bValue = b.amount;
          break;
        case "description":
          aValue = a.description || "";
          bValue = b.description || "";
          break;
        case "dueDate":
          aValue = a.dueDate ? new Date(a.dueDate).getTime() : 0;
          bValue = b.dueDate ? new Date(b.dueDate).getTime() : 0;
          break;
        default:
          aValue = a.dueDate ? new Date(a.dueDate).getTime() : 0;
          bValue = b.dueDate ? new Date(b.dueDate).getTime() : 0;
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
  }, [quotaConfigs, sortField, sortDirection]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  return (
    <Card className="shadow-sm">
      <CardHeader>
        <CardTitle>{translations.titles.quotaConfiguration}</CardTitle>
      </CardHeader>
      <CardContent>
        <TableFrame>
          <Table>
            <TableHeader>
              <TableRow>
                <SortableTableHead
                  sorted={sortField === "dueDate" && sortDirection}
                  onSort={() => handleSort("dueDate")}
                >
                  {translations.labels.dueDate}
                </SortableTableHead>
                <SortableTableHead
                  sorted={sortField === "quotaType" && sortDirection}
                  onSort={() => handleSort("quotaType")}
                >
                  {translations.labels.type}
                </SortableTableHead>
                <SortableTableHead
                  align="right"
                  sorted={sortField === "amount" && sortDirection}
                  onSort={() => handleSort("amount")}
                >
                  {translations.labels.amount}
                </SortableTableHead>
                <SortableTableHead
                  sorted={sortField === "description" && sortDirection}
                  onSort={() => handleSort("description")}
                >
                  {translations.labels.description}
                </SortableTableHead>
                <TableHead>{translations.labels.stage}</TableHead>
                {isAdmin && (
                  <TableHead className="text-center">
                    {translations.labels.actions}
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedQuotas.map((quota) => (
                <TableRow key={quota.id}>
                  <TableCell>
                    <div className="font-medium">
                      {quota.dueDate
                        ? formatDateForDisplay(quota.dueDate)
                        : "-"}
                    </div>
                  </TableCell>
                  <TableCell>
                    <TypeBadge type={quota.quotaType as ContributionType} />
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="font-bold text-emerald-600">
                      {formatCurrency(quota.amount)}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div
                      className="max-w-xs truncate"
                      title={quota.description || ""}
                    >
                      {quota.description || "-"}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div>
                      {quota.quotaType === "works" && quota.stages?.length
                        ? quota.stages
                            .slice()
                            .sort()
                            .map((stage) => `Etapa ${stage}`)
                            .join(", ")
                        : "-"}
                    </div>
                  </TableCell>
                  {isAdmin && (
                    <TableCell>
                      <div className="flex items-center justify-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onEdit(quota)}
                          className="hover:bg-muted h-8 w-8 p-0"
                          title={`${translations.actions.edit} cuota`}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onDelete(quota)}
                          className="hover:bg-destructive/10 hover:text-destructive h-8 w-8 p-0"
                          title={`${translations.actions.delete} cuota`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
              {sortedQuotas.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={isAdmin ? 6 : 5}
                    className="py-12 text-center"
                  >
                    <div className="flex flex-col items-center gap-3">
                      <div className="bg-muted/30 flex h-16 w-16 items-center justify-center rounded-full">
                        <span className="text-muted-foreground text-2xl">
                          ⚙️
                        </span>
                      </div>
                      <p className="text-muted-foreground font-medium">
                        {translations.titles.noQuotasConfigured}
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableFrame>
      </CardContent>
    </Card>
  );
}
