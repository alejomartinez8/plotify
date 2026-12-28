import { redirect } from "next/navigation";
import { getLots } from "@/lib/database/lots";
import { getQuotaConfigs } from "@/lib/database/quotas";
import { buildCoverageForLots } from "@/lib/contribution-coverage";
import { getContributions } from "@/lib/database/contributions";
import IncomeView from "@/components/shared/IncomeView";
import ErrorLayout from "@/components/layout/ErrorLayout";
import { translations } from "@/lib/translations";
import { getUserRole, getVisibleLotIds } from "@/lib/auth";
import { checkLotAccess } from "@/lib/check-lot-access";
import {
  filterVisibleContributions,
  filterVisibleLots,
  isLotVisible,
} from "@/lib/data-visibility";

interface IncomePageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function IncomePage({ searchParams }: IncomePageProps) {
  await checkLotAccess();

  const resolvedSearchParams = await searchParams;
  const visibleLotIds = await getVisibleLotIds();

  const lotParam = resolvedSearchParams.lot;
  if (
    lotParam &&
    typeof lotParam === "string" &&
    isLotVisible(lotParam, visibleLotIds)
  ) {
    const lots = await getLots();
    const lotExists = lots.some((lot) => lot.id === lotParam);
    if (lotExists) {
      redirect(`/income/${lotParam}`);
    }
  }

  // Owners with a single lot go straight to its detail page
  if (visibleLotIds !== null && visibleLotIds.length === 1) {
    redirect(`/income/${visibleLotIds[0]}`);
  }
  let allLots: Awaited<ReturnType<typeof getLots>>;
  let contributions: Awaited<ReturnType<typeof getContributions>>;
  let quotaConfigs: Awaited<ReturnType<typeof getQuotaConfigs>>;
  let userRole: Awaited<ReturnType<typeof getUserRole>>;

  try {
    [allLots, contributions, quotaConfigs, userRole] = await Promise.all([
      getLots(),
      getContributions(),
      getQuotaConfigs(),
      getUserRole(),
    ]);
  } catch (error) {
    return (
      <ErrorLayout
        title={translations.navigation.income}
        message={translations.errors.loadingIncome}
        error={
          error instanceof Error ? error.message : translations.errors.unknown
        }
      />
    );
  }

  const lots = filterVisibleLots(allLots, visibleLotIds);
  const visibleContributions = filterVisibleContributions(
    contributions,
    visibleLotIds
  );

  return (
    <IncomeView
      lots={lots}
      contributions={visibleContributions}
      coverage={buildCoverageForLots(quotaConfigs, visibleContributions, lots)}
      isAdmin={userRole === "admin"}
      isTreasurer={userRole === "treasurer"}
    />
  );
}
