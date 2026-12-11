import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { indexingEnabled } from "@/config/indexing";
import { PublicShell } from "@/components/navigation/Shells";
import { ButtonLink } from "@/components/ui/Button";
import { FoundationPage } from "@/components/ui/FoundationPage";
import { CityOpening } from "@/features/listing-entry/CityOpening";
import { DiscoveryHome } from "@/features/discovery/DiscoveryHome";
import styles from "@/features/discovery/DiscoveryHome.module.css";
import { initialRankAmount } from "@/features/discovery/rank-amount";
import { getPublicDiscovery, liveDiscoveryCities } from "@/server/db/queries/public-discovery";

export const dynamic = "force-dynamic";

type HomeProps = {
  searchParams: Promise<{ amount?: string | string[]; category?: string | string[] }>;
};

export async function generateMetadata({ searchParams }: HomeProps): Promise<Metadata> {
  const [cities, filters] = await Promise.all([liveDiscoveryCities(), searchParams]);
  return {
    title:
      cities.length > 1
        ? "Choose a city"
        : `Real Estate Companies & Marketers in ${cities[0]?.name ?? "Indore"}`,
    alternates: { canonical: "/" },
    robots: !indexingEnabled()
      ? { index: false, follow: false }
      : filters.category || filters.amount
        ? { index: false }
        : undefined,
  };
}

export default async function HomePage({ searchParams }: HomeProps) {
  const [{ amount, category }, cities] = await Promise.all([searchParams, liveDiscoveryCities()]);
  const requestedFilter = Array.isArray(category) ? category[0] : category;
  if (cities.length > 1 && (amount || category)) {
    const city = cities.find(({ slug }) => slug === "indore") ?? cities[0];
    const query = new URLSearchParams();
    if (amount) query.set("amount", initialRankAmount(amount));
    if (requestedFilter) query.set("category", requestedFilter);
    redirect(`/${city.slug}?${query}`);
  }
  if (cities.length > 1)
    return (
      <PublicShell>
        <FoundationPage
          eyebrow="Realrank Index"
          title="Choose your city"
          description="Explore local real estate companies and marketers."
        >
          <ul className={styles.rrLiveCities} aria-label="Live cities">
            {cities.map(({ slug, name, state }) => (
              <li key={slug}>
                <ButtonLink href={`/${slug}`}>
                  {name}
                  <small>{state}</small>
                </ButtonLink>
              </li>
            ))}
          </ul>
          <CityOpening />
          <p>
            Already listed? <ButtonLink href="/access">Login</ButtonLink>
          </p>
        </FoundationPage>
      </PublicShell>
    );
  const slug = cities[0]?.slug ?? "indore";
  const discovery = await getPublicDiscovery(slug, requestedFilter ?? null);
  return (
    <PublicShell home city={discovery.city.name}>
      <DiscoveryHome
        discovery={discovery}
        initialAmountRupees={initialRankAmount(amount)}
        cityOpening={<CityOpening />}
      />
    </PublicShell>
  );
}
