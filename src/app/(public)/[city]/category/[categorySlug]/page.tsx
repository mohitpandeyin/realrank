import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { PublicShell } from "@/components/navigation/Shells";
import { DiscoveryHome } from "@/features/discovery/DiscoveryHome";
import { getPublicDiscovery } from "@/server/db/queries/public-discovery";

type CategoryPageProps = { params: Promise<{ city: string; categorySlug: string }> };
const getDiscovery = cache(getPublicDiscovery);

async function resolveCategory({ params }: CategoryPageProps) {
  const { city, categorySlug } = await params;
  const discovery = await getDiscovery(city, categorySlug);
  const category = discovery.filters.find(({ slug }) => slug === discovery.activeFilterSlug);
  if (!discovery.city.id || !category) notFound();
  return { discovery, category };
}

export async function generateMetadata(props: CategoryPageProps): Promise<Metadata> {
  const { discovery, category } = await resolveCategory(props);
  return {
    title: `${category.name} real estate companies in ${discovery.city.name}`,
    alternates: { canonical: `/${discovery.city.slug}/category/${category.slug}` },
    robots: { index: false },
  };
}

export default async function CategoryPage(props: CategoryPageProps) {
  const { discovery } = await resolveCategory(props);
  return (
    <PublicShell home city={discovery.city.name} cityHref="/">
      <DiscoveryHome
        discovery={discovery}
        cityPath={`/${discovery.city.slug}`}
        initialAmountRupees="10"
      />
    </PublicShell>
  );
}
