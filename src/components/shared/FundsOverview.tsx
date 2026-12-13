import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { translations } from "@/lib/translations";
import { formatCurrency } from "@/lib/utils";
import TypeBadge from "@/components/shared/TypeBadge";
import FinancialChart from "@/components/shared/FinancialChart";
import { ContributionType } from "@/types/contributions.types";
import { MonthlyDataPoint } from "@/lib/database/balances";

interface FundBalance {
  income: number;
  expenses: number;
  balance: number;
}

interface FundsOverviewProps {
  fundsData: {
    maintenance: FundBalance;
    works: FundBalance;
    others: FundBalance;
    consolidated: FundBalance;
  };
  monthlyData: MonthlyDataPoint[];
}

export default function FundsOverview({
  fundsData,
  monthlyData,
}: FundsOverviewProps) {
  const fundCategories: { key: ContributionType; data: FundBalance }[] = [
    { key: "maintenance", data: fundsData.maintenance },
    { key: "works", data: fundsData.works },
    { key: "others", data: fundsData.others },
  ];

  const getBalanceColorClass = (balance: number) => {
    if (balance > 0) return "text-green-600";
    if (balance < 0) return "text-red-600";
    return "text-gray-600";
  };

  return (
    <div className="space-y-6">
      {/* Consolidated Financial Summary Card */}
      <Card className="border border-gray-200 bg-white transition-all duration-200 hover:border-gray-300 hover:bg-gray-50 hover:shadow-md">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <CardTitle className="text-xl font-bold text-gray-800">
              {translations.titles.financialSummary}
            </CardTitle>
            <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
              <span className="text-xs">📊</span>
              {translations.labels.consolidated}
            </span>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Main consolidated metrics */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <Link href="/income" className="block">
              <div className="cursor-pointer rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-center transition-all duration-200 hover:border-emerald-300 hover:bg-emerald-100 hover:shadow-md">
                <div className="mb-2 text-sm font-medium text-emerald-700">
                  {translations.labels.income}
                </div>
                <div className="text-2xl font-bold text-emerald-600">
                  {formatCurrency(fundsData.consolidated.income)}
                </div>
                <div className="mt-1 text-xs text-emerald-600 opacity-70">
                  {translations.labels.clickForDetails}
                </div>
              </div>
            </Link>
            <Link href="/expenses" className="block">
              <div className="cursor-pointer rounded-lg border border-gray-200 bg-gray-50 p-4 text-center transition-all duration-200 hover:border-gray-300 hover:bg-gray-100 hover:shadow-md">
                <div className="mb-2 text-sm font-medium text-gray-700">
                  {translations.labels.expenses}
                </div>
                <div className="text-2xl font-bold text-gray-900">
                  {formatCurrency(fundsData.consolidated.expenses)}
                </div>
                <div className="mt-1 text-xs text-gray-700 opacity-70">
                  {translations.labels.clickForDetails}
                </div>
              </div>
            </Link>
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 text-center">
              <div className="mb-2 text-sm font-medium text-gray-700">
                {translations.labels.balance}
              </div>
              <div
                className={`text-2xl font-bold ${getBalanceColorClass(
                  fundsData.consolidated.balance
                )}`}
              >
                {formatCurrency(fundsData.consolidated.balance)}
              </div>
            </div>
          </div>

          {/* Per-fund cash box (caja) breakdown */}
          <div className="border-t pt-4">
            <h4 className="mb-3 text-sm font-semibold text-gray-700">
              {translations.labels.breakdownOf} {translations.labels.balance}:
            </h4>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {fundCategories.map(({ key, data }) => (
                <div
                  key={key}
                  className="overflow-hidden rounded-lg border border-gray-200 bg-gray-50"
                >
                  {/* Header */}
                  <div className="flex items-center justify-between border-b border-gray-200 bg-gray-100 px-4 py-2">
                    <TypeBadge type={key} />
                  </div>
                  {/* Rows */}
                  <div className="divide-y divide-gray-100">
                    <div className="flex items-center justify-between px-4 py-2">
                      <span className="text-xs text-gray-500">
                        {translations.labels.income}
                      </span>
                      <span className="text-sm font-medium text-emerald-600">
                        {formatCurrency(data.income)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between px-4 py-2">
                      <span className="text-xs text-gray-500">
                        {translations.labels.expenses}
                      </span>
                      <span className="text-sm font-medium text-red-500">
                        {formatCurrency(data.expenses)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between bg-white px-4 py-2">
                      <span className="text-xs font-semibold text-gray-700">
                        {translations.labels.balance}
                      </span>
                      <span
                        className={`text-sm font-bold ${getBalanceColorClass(data.balance)}`}
                      >
                        {formatCurrency(data.balance)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Monthly Income vs Expenses Chart */}
          <div className="border-t pt-4">
            <h4 className="mb-3 text-sm font-semibold text-gray-700">
              {translations.labels.evolutionChart}
            </h4>
            <FinancialChart data={monthlyData} />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
