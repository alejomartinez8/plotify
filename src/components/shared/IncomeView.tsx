"use client";

import React, { useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { ContributionCoverage } from "@/lib/contribution-coverage";
import { Lot } from "@/types/lots.types";
import { Contribution } from "@/types/contributions.types";
import { translations } from "@/lib/translations";
import ContributionModal from "../modals/ContributionModal";
import ConfirmationModal from "../modals/ConfirmationModal";
import ApprovalNoteModal, {
  ApprovalActionKind,
} from "../modals/ApprovalNoteModal";
import ApprovalHistoryModal from "../modals/ApprovalHistoryModal";
import FilterSection from "@/components/shared/FilterSection";
import IncomeReceiptTable, {
  IncomeType,
} from "@/components/shared/IncomeReceiptTable";
import PayerPendingNotice from "@/components/shared/PayerPendingNotice";
import { isPayerPending } from "@/lib/third-party-receipt";
import SummarySection from "@/components/shared/SummarySection";
import NewContributionButton from "@/components/shared/NewContributionButton";
import { ExportButton } from "@/components/shared/ExportButton";
import { exportIncomesAction } from "@/lib/actions/export-actions";
import {
  approveContributionAction,
  unapproveContributionAction,
} from "@/lib/actions/approval-actions";

interface IncomeViewProps {
  contributions: Contribution[];
  lots: Lot[];
  coverage?: ContributionCoverage;
  isAdmin?: boolean;
  isTreasurer?: boolean;
}

export default function IncomeView({
  contributions,
  lots,
  coverage,
  isAdmin = false,
  isTreasurer = false,
}: IncomeViewProps) {
  const [editingContribution, setEditingContribution] =
    useState<Contribution | null>(null);
  const [deletingContribution, setDeletingContribution] =
    useState<Contribution | null>(null);
  const [approvalTarget, setApprovalTarget] = useState<{
    contribution: Contribution;
    action: ApprovalActionKind;
  } | null>(null);
  const [isApprovalLoading, setIsApprovalLoading] = useState(false);
  const [historyTarget, setHistoryTarget] = useState<Contribution | null>(null);

  const searchParams = useSearchParams();
  const router = useRouter();

  const typeParam = searchParams.get("type") as IncomeType | null;
  const isValidType =
    !!typeParam &&
    ["all", "maintenance", "works", "others"].includes(typeParam);
  const incomeFilter: IncomeType = isValidType ? typeParam! : "all";
  const yearFilter = searchParams.get("year") || "all";
  const onlyPendingPayer = isAdmin && searchParams.get("payer") === "pending";

  // Clear an invalid "type" URL parameter
  useEffect(() => {
    if (typeParam && !isValidType) {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("type");
      router.replace(`?${params.toString()}`, { scroll: false });
    }
  }, [typeParam, isValidType, searchParams, router]);

  const handleIncomeFilterChange = (incomeType: IncomeType) => {
    const params = new URLSearchParams(searchParams.toString());
    if (incomeType !== "all") {
      params.set("type", incomeType);
    } else {
      params.delete("type");
    }

    // Update URL without causing a page refresh
    router.replace(`?${params.toString()}`, { scroll: false });
  };

  const handleYearFilterChange = (year: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (year !== "all") {
      params.set("year", year);
    } else {
      params.delete("year");
    }

    // Update URL without causing a page refresh
    router.replace(`?${params.toString()}`, { scroll: false });
  };

  const handleLotNavigation = (lotId: string) => {
    if (lotId !== "__all__") {
      router.push(`/income/${lotId}`);
    }
  };

  const getLotInfo = (lotId: string | number) => {
    return lots.find((lot) => lot.id === lotId);
  };

  const handleContributionSuccess = () => {
    setEditingContribution(null);
  };

  const handleDeleteConfirm = async () => {
    if (!deletingContribution) return;

    try {
      const { deleteContributionAction } =
        await import("@/lib/actions/contribution-actions");
      await deleteContributionAction(deletingContribution.id);
    } catch (error) {
      console.error("Error deleting contribution:", error);
    } finally {
      setDeletingContribution(null);
    }
  };

  const handleApprovalConfirm = async (note: string) => {
    if (!approvalTarget) return;

    setIsApprovalLoading(true);
    try {
      const { contribution, action } = approvalTarget;
      if (action === "approve") {
        await approveContributionAction(contribution.id, note || undefined);
      } else {
        await unapproveContributionAction(contribution.id, note || undefined);
      }
    } catch (error) {
      console.error("Error updating approval status:", error);
    } finally {
      setIsApprovalLoading(false);
      setApprovalTarget(null);
    }
  };

  // Extract unique years from contributions for filter options
  const availableYears = React.useMemo(() => {
    const years = new Set<string>();
    contributions.forEach((contribution) => {
      const date = new Date(contribution.date);
      if (!isNaN(date.getTime())) {
        years.add(date.getFullYear().toString());
      }
    });
    return Array.from(years).sort((a, b) => parseInt(b) - parseInt(a)); // Sort descending (newest first)
  }, [contributions]);

  const yearFilterOptions = React.useMemo(
    () => [
      { value: "all", label: translations.filters.allYears },
      ...availableYears.map((year) => ({ value: year, label: year })),
    ],
    [availableYears]
  );

  const pendingPayerCount = React.useMemo(
    () => contributions.filter(isPayerPending).length,
    [contributions]
  );

  // Filter contributions by year and, on request, by pending third party
  const filteredContributions = React.useMemo(() => {
    const visible = onlyPendingPayer
      ? contributions.filter(isPayerPending)
      : contributions;
    if (yearFilter === "all") {
      return visible;
    }
    return visible.filter((contribution) => {
      const date = new Date(contribution.date);
      return (
        !isNaN(date.getTime()) && date.getFullYear().toString() === yearFilter
      );
    });
  }, [contributions, yearFilter, onlyPendingPayer]);

  // Calculate summary based on current filters
  const incomeSummary = React.useMemo(() => {
    let contributionsToSummarize = filteredContributions;

    // If type filter is applied, only use filtered contributions for summary
    if (incomeFilter !== "all") {
      contributionsToSummarize = contributionsToSummarize.filter(
        (c) => c.type === incomeFilter
      );
    }

    const maintenanceContributions = contributionsToSummarize.filter(
      (c) => c.type === "maintenance"
    );
    const worksContributions = contributionsToSummarize.filter(
      (c) => c.type === "works"
    );
    const othersContributions = contributionsToSummarize.filter(
      (c) => c.type === "others"
    );

    return {
      maintenance: {
        total: maintenanceContributions.reduce((sum, c) => sum + c.amount, 0),
      },
      works: {
        total: worksContributions.reduce((sum, c) => sum + c.amount, 0),
      },
      others: {
        total: othersContributions.reduce((sum, c) => sum + c.amount, 0),
      },
    };
  }, [filteredContributions, incomeFilter]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header with unified filters and actions */}
      <FilterSection
        title="Aportes"
        actionButton={
          isAdmin ? (
            <div className="flex items-center gap-2">
              <ExportButton
                onExport={exportIncomesAction}
                variant="outline"
                size="default"
              >
                {translations.actions.export} {translations.labels.income} CSV
              </ExportButton>
              <NewContributionButton isAdmin={isAdmin} lots={lots} />
            </div>
          ) : null
        }
        typeFilter={{
          value: incomeFilter,
          onChange: (value) => handleIncomeFilterChange(value as IncomeType),
          options: [
            { value: "all", label: translations.filters.allIncome },
            { value: "maintenance", label: translations.labels.maintenance },
            { value: "works", label: translations.labels.works },
            { value: "others", label: translations.labels.others },
          ],
        }}
        yearFilter={{
          value: yearFilter,
          onChange: handleYearFilterChange,
          options: yearFilterOptions,
        }}
        lotFilter={{
          value: "__all__",
          onChange: handleLotNavigation,
          lots: lots,
        }}
      />

      {isAdmin && (
        <PayerPendingNotice
          count={pendingPayerCount}
          isFiltered={onlyPendingPayer}
        />
      )}

      {/* Income Summary */}
      <SummarySection
        items={[
          {
            type: "maintenance",
            total: incomeSummary.maintenance.total,
            show: incomeFilter === "all" || incomeFilter === "maintenance",
          },
          {
            type: "works",
            total: incomeSummary.works.total,
            show: incomeFilter === "all" || incomeFilter === "works",
          },
          {
            type: "others",
            total: incomeSummary.others.total,
            show: incomeFilter === "all" || incomeFilter === "others",
          },
        ]}
      />

      <div className="mt-6">
        <IncomeReceiptTable
          contributions={filteredContributions}
          lots={lots}
          incomeFilter={incomeFilter}
          coverage={coverage}
          isAdmin={isAdmin}
          isTreasurer={isTreasurer}
          onEdit={setEditingContribution}
          onDelete={setDeletingContribution}
          onApprove={(contribution) =>
            setApprovalTarget({ contribution, action: "approve" })
          }
          onUnapprove={(contribution) =>
            setApprovalTarget({ contribution, action: "unapprove" })
          }
          onViewHistory={setHistoryTarget}
        />
      </div>

      {/* Edit Modal */}
      {editingContribution && isAdmin && (
        <ContributionModal
          contribution={editingContribution}
          onClose={() => setEditingContribution(null)}
          onSuccess={handleContributionSuccess}
          lots={lots}
          lotsLoading={false}
        />
      )}

      {/* Delete Confirmation Modal */}
      {isAdmin && (
        <ConfirmationModal
          isOpen={!!deletingContribution}
          title={translations.confirmations.deleteTitle}
          message={`¿Estás seguro de que quieres eliminar la contribución de ${
            deletingContribution
              ? getLotInfo(deletingContribution.lotId)?.owner
              : ""
          }? Esta acción no se puede deshacer.`}
          onConfirm={handleDeleteConfirm}
          onClose={() => setDeletingContribution(null)}
          variant="danger"
        />
      )}

      {/* Approve / Unapprove Modal */}
      {approvalTarget && (
        <ApprovalNoteModal
          isOpen={!!approvalTarget}
          action={approvalTarget.action}
          onClose={() => setApprovalTarget(null)}
          onConfirm={handleApprovalConfirm}
          isLoading={isApprovalLoading}
        />
      )}

      {/* Approval History Modal */}
      {historyTarget && (
        <ApprovalHistoryModal
          recordType="contribution"
          recordId={historyTarget.id}
          onClose={() => setHistoryTarget(null)}
        />
      )}
    </div>
  );
}
