import { redirect } from "next/navigation";

interface LegacyReceiptsPageProps {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}

// Receipts now live under the accounts section; keep old links working
export default async function LegacyReceiptsPage({
  searchParams,
}: LegacyReceiptsPageProps) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (typeof value === "string") params.set(key, value);
  }
  const query = params.toString();
  redirect(`/accounts/receipts${query ? `?${query}` : ""}`);
}
