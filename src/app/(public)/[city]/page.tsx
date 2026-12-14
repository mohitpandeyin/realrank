import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";
import { PublicShell } from "@/components/navigation/Shells";
import { DiscoveryHome } from "@/features/discovery/DiscoveryHome";
import { initialRankAmount } from "@/features/discovery/rank-amount";
import { getPublicDiscovery, liveDiscoveryCities } from "@/server/db/queries/public-discovery";

type CityPageProps = {
  params: Promise<{ city: string }>;
  searchParams: Promise<{
    amount?: string | string[];
    category?: string | string[];
    page?: string | string[];
  }>;
};
const citiesForRequest = cache(liveDiscoveryCities);

export async function generateMetadata({ params }: CityPageProps): Promise<Metadata> {
  const [{ city }, cities] = await Promise.all([params, citiesForRequest()]);
  const match = cities.find(({ slug }) => slug === city);
  if (!match) return {};
  return {
    title: `Real Estate Companies in ${match.name}`,
    alternates: { canonical: city === "indore" ? "/" : `/${city}` },
    robots: { index: false },
  };
}

export default async function CityPage({ params, searchParams }: CityPageProps) {
  const [{ city }, { amount, category, page }, cities] = await Promise.all([
    params,
    searchParams,
    citiesForRequest(),
  ]);
  if (cities.length <= 1 && city === (cities[0]?.slug ?? "indore")) {
    const query = new URLSearchParams();
    if (amount) query.set("amount", initialRankAmount(amount));
    if (category) query.set("category", Array.isArray(category) ? category[0] : category);
    if (page) query.set("page", Array.isArray(page) ? page[0] : page);
    permanentRedirect(query.size ? `/?${query}` : "/");
  }
  if (!cities.some(({ slug }) => slug === city)) notFound();
  const discovery = await getPublicDiscovery(
    city,
    Array.isArray(category) ? category[0] : (category ?? null),
  );
  if (!discovery.city.id || (category && !discovery.activeFilterSlug)) notFound();
  if (discovery.activeFilterSlug && !amount)
    permanentRedirect(
      `/${city}/category/${discovery.activeFilterSlug}${page ? "?" + new URLSearchParams({ page: Array.isArray(page) ? page[0] : page }) : ""}`,
    );
  return (
    <PublicShell home currentCity={discovery.city} cities={cities}>
      <DiscoveryHome
        discovery={discovery}
        cityPath={`/${city}`}
        initialAmountRupees={initialRankAmount(amount)}
        requestedPage={page}
      />
    </PublicShell>
  );
}
