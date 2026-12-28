"use client";

import React, { useState, useMemo } from "react";
import { Edit, Plus } from "lucide-react";
import { Lot } from "@/types/lots.types";
import { Contribution } from "@/types/contributions.types";
import { translations } from "@/lib/translations";
import {
  formatCurrency,
  formatDateForDisplay,
  getStatusColor,
  buildQuotaBreakdown,
  QuotaLineStatus,
} from "@/lib/utils";
import { buildContributionCoverage } from "@/lib/contribution-coverage";
import { LotDebtDetail } from "@/types/quotas.types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/Select";
import TypeBadge from "@/components/shared/TypeBadge";
import ContributionDescriptionCell from "@/components/shared/ContributionDescriptionCell";
import ContributionRowMenu from "@/components/shared/ContributionRowMenu";
import SupportCell from "@/components/shared/SupportCell";
import ThirdPartyReceiptCell from "@/components/shared/ThirdPartyReceiptCell";
import WhatsAppLotReportButton from "@/components/shared/WhatsAppLotReportButton";
import ContributionModal from "@/components/modals/ContributionModal";
import LotModal from "@/components/modals/LotModal";
import ConfirmationModal from "@/components/modals/ConfirmationModal";
import { deleteContributionAction } from "@/lib/actions/contribution-actions";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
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

interface QuotaConfig {
  id: string;
  quotaType: string;
  amount: number;
  description: string | null;
  dueDate: string | null;
  stages: number[];
}

interface LotDetailViewProps {
  lot: Lot & { contributions: Contribution[] };
  contributions: Contribution[];
  allLots: Lot[];
  isAdmin?: boolean;
  debtDetail?: LotDebtDetail | null;
  quotaConfigs?: QuotaConfig[];
}

type SortField = "date" | "description" | "amount" | "receiptNumber";
type SortDirection = "asc" | "desc";

export default function LotDetailView({
  lot,
  contributions,
  allLots,
  isAdmin = false,
  debtDetail,
  quotaConfigs = [],
}: LotDetailViewProps) {
  const [editingContribution, setEditingContribution] =
    useState<Contribution | null>(null);
  const [deletingContribution, setDeletingContribution] =
    useState<Contribution | null>(null);
  const [isEditingLot, setIsEditingLot] = useState(false);
  const [showNewContributionModal, setShowNewContributionModal] =
    useState(false);
  const [sortField, setSortField] = useState<SortField>("date");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  // Sort contributions
  const sortedContributions = useMemo(() => {
    return [...contributions].sort((a, b) => {
      let aValue: string | number | Date;
      let bValue: string | number | Date;

      switch (sortField) {
        case "date":
          aValue = new Date(a.date);
          bValue = new Date(b.date);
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
  }, [contributions, sortField, sortDirection]);

  // Calculate totals by fund type.
  // maintenance/works use debtDetail (filtered by activeFrom) for the Paid vs Owes cards.
  // total uses ALL contributions so the payments table TOTAL row matches what's visible.
  const fundTotals = useMemo(() => {
    const allTotal = contributions.reduce((s, c) => s + c.amount, 0);

    const othersTotal = contributions
      .filter((contribution) => contribution.type === "others")
      .reduce((total, contribution) => total + contribution.amount, 0);

    const maintenanceTotal =
      debtDetail?.maintenanceContributions ??
      contributions
        .filter((contribution) => contribution.type === "maintenance")
        .reduce((total, contribution) => total + contribution.amount, 0);

    const worksTotal =
      debtDetail?.worksContributions ??
      contributions
        .filter((contribution) => contribution.type === "works")
        .reduce((total, contribution) => total + contribution.amount, 0);

    return {
      maintenance: maintenanceTotal,
      works: worksTotal,
      others: othersTotal,
      total: allTotal,
    };
  }, [contributions, debtDetail]);

  const quotaBreakdown = useMemo<QuotaLineStatus[]>(() => {
    if (!quotaConfigs.length) return [];
    return buildQuotaBreakdown(quotaConfigs, contributions, lot);
  }, [quotaConfigs, contributions, lot]);

  const coverage = useMemo(
    () => buildContributionCoverage(quotaConfigs, contributions, lot),
    [quotaConfigs, contributions, lot]
  );

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection(field === "date" ? "desc" : "asc");
    }
  };

  const handleDeleteConfirm = () => {
    if (!deletingContribution) return;

    startTransition(async () => {
      const result = await deleteContributionAction(deletingContribution.id);
      if (result.success) {
        router.refresh();
      }
      setDeletingContribution(null);
    });
  };

  const handleContributionSuccess = () => {
    setEditingContribution(null);
    router.refresh();
  };

  const handleNewContributionSuccess = () => {
    setShowNewContributionModal(false);
    router.refresh();
  };

  const handleLotSuccess = () => {
    setIsEditingLot(false);
    router.refresh();
  };

  const handleLotChange = (selectedLotId: string) => {
    if (selectedLotId !== lot.id) {
      // Check if we're in income context
      if (window.location.pathname.startsWith("/income/")) {
        router.push(`/income/${selectedLotId}`);
      } else {
        router.push(`/income/${selectedLotId}`);
      }
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Filter Section with Back Button and Lot Selector */}
      <div className="mb-8">
        <div className="flex flex-col gap-6 sm:gap-4">
          {/* Back Button and Title Row */}
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-foreground text-2xl font-bold">
                  {translations.labels.lot} {lot.lotNumber}
                </h1>
                <span className="inline-flex flex-shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                  {translations.labels.stage} {lot.stage}
                </span>
              </div>
              <p className="text-muted-foreground mt-1 text-lg">{lot.owner}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isAdmin && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditingLot(true)}
                  className="gap-2"
                >
                  <Edit className="h-4 w-4" />
                  {translations.titles.editLot}
                </Button>
              )}
              {debtDetail && (
                <WhatsAppLotReportButton
                  lotNumber={lot.lotNumber}
                  owner={lot.owner}
                  debtDetail={debtDetail}
                  quotaBreakdown={quotaBreakdown}
                  contributions={contributions}
                />
              )}
            </div>
          </div>

          {/* Lot Selector Section - Only for admins */}
          {isAdmin && (
            <div className="border-t pt-4">
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground text-sm font-medium">
                  {translations.labels.goToLot}
                </span>
                <Select value={lot.id} onValueChange={handleLotChange}>
                  <SelectTrigger className="w-[200px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {allLots.map((lotOption) => (
                      <SelectItem key={lotOption.id} value={lotOption.id}>
                        Lote {lotOption.lotNumber} - {lotOption.owner}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-8">
        {/* Financial Summary Cards */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {/* Total Contributions */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">
                {translations.labels.totalPaid}
              </CardTitle>
              <div className="text-muted-foreground h-4 w-4">💰</div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-emerald-600">
                {formatCurrency(fundTotals.total)}
              </div>
              <p className="text-muted-foreground text-xs">
                {translations.labels.contributionsMade}
              </p>
            </CardContent>
          </Card>

          {/* Outstanding Balance */}
          {debtDetail && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  {translations.labels.totalOwed}
                </CardTitle>
                <div className="text-muted-foreground h-4 w-4">⚖️</div>
              </CardHeader>
              <CardContent>
                <div
                  className={`text-2xl font-bold ${debtDetail.outstandingBalance > 0 ? "text-red-600" : "text-green-600"}`}
                >
                  {formatCurrency(debtDetail.outstandingBalance)}
                </div>
                <div className="mt-1">
                  <span
                    className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${getStatusColor(debtDetail.status)}`}
                  >
                    {debtDetail.status === "current"
                      ? translations.labels.current
                      : translations.labels.overdue}
                  </span>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Initial Debt */}
          {debtDetail && debtDetail.initialWorksDebt > 0 && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  {translations.labels.initialDebt}
                </CardTitle>
                <div className="text-muted-foreground h-4 w-4">📋</div>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-gray-700">
                  {formatCurrency(debtDetail.initialWorksDebt)}
                </div>
                <p className="text-muted-foreground text-xs">
                  {translations.labels.initialDebtBalance}
                </p>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Breakdown by Type */}
        {debtDetail && (
          <div className="grid gap-6 md:grid-cols-2">
            {/* Maintenance Card */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                <div className="flex items-center gap-2">
                  <TypeBadge type="maintenance" />
                  <CardTitle className="text-base">
                    {translations.labels.maintenance}
                  </CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-xl font-bold text-emerald-600">
                      {formatCurrency(fundTotals.maintenance)}
                    </div>
                    <p className="text-muted-foreground text-sm">
                      {translations.labels.paid}
                    </p>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-red-600">
                      {formatCurrency(debtDetail.maintenanceDebt)}
                    </div>
                    <p className="text-muted-foreground text-sm">
                      {translations.labels.owes}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Works Card */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                <div className="flex items-center gap-2">
                  <TypeBadge type="works" />
                  <CardTitle className="text-base">
                    {translations.labels.works}
                  </CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-xl font-bold text-emerald-600">
                      {formatCurrency(fundTotals.works)}
                    </div>
                    <p className="text-muted-foreground text-sm">
                      {translations.labels.paid}
                    </p>
                  </div>
                  <div>
                    <div className="text-xl font-bold text-red-600">
                      {formatCurrency(debtDetail.worksDebt)}
                    </div>
                    <p className="text-muted-foreground text-sm">
                      {translations.labels.owes}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Quota Breakdown Table */}
        {quotaBreakdown.length > 0 && (
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>{translations.titles.quotaBreakdown}</CardTitle>
            </CardHeader>
            <CardContent>
              <TableFrame>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{translations.labels.description}</TableHead>
                      <TableHead>{translations.labels.type}</TableHead>
                      <TableHead className="text-right">
                        {translations.labels.amount}
                      </TableHead>
                      <TableHead>{translations.labels.status}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {quotaBreakdown.map((line, index) => (
                      <TableRow key={line.id + index}>
                        <TableCell className="font-medium">
                          {line.label}
                        </TableCell>
                        <TableCell>
                          <TypeBadge
                            type={
                              line.quotaType === "initial"
                                ? "works"
                                : (line.quotaType as "maintenance" | "works")
                            }
                          />
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          {formatCurrency(line.amount)}
                        </TableCell>
                        <TableCell>
                          {line.status === "paid" && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-1 text-xs font-semibold text-green-800">
                              ✅ {translations.labels.paid}
                            </span>
                          )}
                          {line.status === "partial" && (
                            <span className="inline-flex flex-col rounded-full bg-yellow-100 px-2 py-1 text-xs font-semibold text-yellow-800">
                              ⚠️ Parcial ({formatCurrency(line.paidAmount)} /{" "}
                              {formatCurrency(line.amount)})
                            </span>
                          )}
                          {line.status === "owed" && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-1 text-xs font-semibold text-red-800">
                              🔴 {translations.labels.owes}
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableFrame>
            </CardContent>
          </Card>
        )}

        {/* Payments Table */}
        <Card className="shadow-sm">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{translations.titles.paymentHistory}</CardTitle>
              {isAdmin && (
                <Button
                  onClick={() => setShowNewContributionModal(true)}
                  size="sm"
                  className="gap-2"
                >
                  <Plus className="h-4 w-4" />
                  {translations.titles.newContribution}
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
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
                    <TableHead>
                      {translations.labels.thirdPartyReceipt}
                    </TableHead>
                    {isAdmin && (
                      <StickyTableHead>
                        <span className="sr-only">
                          {translations.labels.actions}
                        </span>
                      </StickyTableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedContributions.map((contribution) => (
                    <TableRow key={contribution.id}>
                      <TableCell>
                        <div className="font-medium">
                          {formatDateForDisplay(contribution.date)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <ContributionDescriptionCell
                          contribution={contribution}
                          coverage={coverage[contribution.id]}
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
                      {isAdmin && (
                        <StickyTableCell>
                          <ContributionRowMenu
                            contribution={contribution}
                            lotNumber={lot.lotNumber}
                            isAdmin
                            onEdit={() => setEditingContribution(contribution)}
                            onDelete={
                              isPending
                                ? undefined
                                : () => setDeletingContribution(contribution)
                            }
                          />
                        </StickyTableCell>
                      )}
                    </TableRow>
                  ))}
                  {sortedContributions.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={isAdmin ? 6 : 5}
                        className="py-12 text-center"
                      >
                        <div className="flex flex-col items-center gap-3">
                          <div className="bg-muted/30 flex h-16 w-16 items-center justify-center rounded-full">
                            <span className="text-muted-foreground text-2xl">
                              💰
                            </span>
                          </div>
                          <p className="text-muted-foreground font-medium">
                            {translations.messages.noContributionsForLot}
                          </p>
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
                {sortedContributions.length > 0 && (
                  <TableFooter>
                    <TableRow>
                      <TableCell className="font-semibold" colSpan={2}>
                        {translations.labels.total || "TOTAL"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="font-bold text-emerald-600">
                          {formatCurrency(fundTotals.total)}
                        </div>
                      </TableCell>
                      <TableCell colSpan={isAdmin ? 3 : 2} />
                    </TableRow>
                  </TableFooter>
                )}
              </Table>
            </TableFrame>
          </CardContent>
        </Card>

        {/* Edit Lot Modal */}
        {isEditingLot && isAdmin && (
          <LotModal
            lot={lot}
            onClose={() => setIsEditingLot(false)}
            onSuccess={handleLotSuccess}
          />
        )}

        {/* Edit Modal */}
        {editingContribution && isAdmin && (
          <ContributionModal
            contribution={editingContribution}
            onClose={() => setEditingContribution(null)}
            onSuccess={handleContributionSuccess}
            lots={[lot]}
            lotsLoading={false}
          />
        )}

        {/* New Contribution Modal */}
        {showNewContributionModal && isAdmin && (
          <ContributionModal
            onClose={() => setShowNewContributionModal(false)}
            onSuccess={handleNewContributionSuccess}
            lots={[lot]}
            lotsLoading={false}
            defaultLotId={lot.id}
          />
        )}

        {/* Delete Confirmation Modal */}
        {isAdmin && (
          <ConfirmationModal
            isOpen={!!deletingContribution}
            title={translations.confirmations.deleteTitle}
            message={translations.confirmations.deleteContribution}
            onConfirm={handleDeleteConfirm}
            onClose={() => setDeletingContribution(null)}
            variant="danger"
          />
        )}
      </div>
    </div>
  );
}
