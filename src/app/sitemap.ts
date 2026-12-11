import type { MetadataRoute } from "next";
import { indexingEnabled, metadataOrigin } from "@/config/indexing";
import { indexableProfileSlugs } from "@/server/db/queries/profiles";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!indexingEnabled()) return [];
  const origin = metadataOrigin();
  const publicPages = ["/", "/how-it-works", "/ranking-policy", "/help"];
  const profiles = await indexableProfileSlugs();
  return [
    ...publicPages.map((path) => ({ url: new URL(path, origin).href })),
    ...profiles.map((profile) => ({
      url: new URL("/entity/" + profile.slug, origin).href,
      lastModified: new Date(profile.updated),
    })),
  ];
}
