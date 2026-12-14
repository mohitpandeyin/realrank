import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { indexingEnabled } from "@/config/indexing";
import { PublicShell } from "@/components/navigation/Shells";
import { DiscoveryHome } from "@/features/discovery/DiscoveryHome";
import { discoveryCityCookie, preferredDiscoveryCity } from "@/features/discovery/city-preference";
import { initialRankAmount } from "@/features/discovery/rank-amount";
import { getPublicDiscovery, liveDiscoveryCities } from "@/server/db/queries/public-discovery";

export const dynamic = "force-dynamic";
type HomeProps = {
  searchParams: Promise<{
    amount?: string | string[];
    category?: string | string[];
    page?: string | string[];
  }>;
};

export async function generateMetadata({ searchParams }: HomeProps): Promise<Metadata> {
  const filters = await searchParams;
  return {
    title: "Real Estate Companies & Marketers in Indore",
    alternates: { canonical: "/" },
    robots: !indexingEnabled()
      ? { index: false, follow: false }
      : filters.category || filters.amount || filters.page
        ? { index: false }
        : undefined,
  };
}

export default async function HomePage({ searchParams }: HomeProps) {
  const [{ amount, category, page }, cities, jar] = await Promise.all([
    searchParams,
    liveDiscoveryCities(),
    cookies(),
  ]);
  const preferred = preferredDiscoveryCity(cities, jar.get(discoveryCityCookie)?.value);
  const requestedFilter = Array.isArray(category) ? category[0] : category;
  if (preferred.slug !== "indore" && cities.length > 1) {
    const query = new URLSearchParams();
    if (amount) query.set("amount", initialRankAmount(amount));
    if (requestedFilter) query.set("category", requestedFilter);
    if (page) query.set("page", Array.isArray(page) ? page[0] : page);
    redirect(`/${preferred.slug}${query.size ? "?" + query : ""}`);
  }
  const discovery = await getPublicDiscovery(preferred.slug, requestedFilter ?? null);
  return (
    <PublicShell home currentCity={discovery.city} cities={cities}>
      <DiscoveryHome
        discovery={discovery}
        initialAmountRupees={initialRankAmount(amount)}
        requestedPage={page}
      />
    </PublicShell>
  );
}
