import "server-only";

import { sql } from "drizzle-orm";
import { getDatabase } from "../client";

export type CatalogCity = {
  slug: string;
  name: string;
  state: string;
  district: string | null;
  status: "LIVE" | "UNOPENED" | "EMPTY";
};

export async function searchCityCatalog(search: string): Promise<CatalogCity[]> {
  const query = search
    .normalize("NFKC")
    .toLowerCase()
    .trim()
    .replace(/[\s,]+/gu, " ");
  if (query.length < 2 || query.length > 80) return [];
  if (!process.env.DATABASE_URL && process.env.NODE_ENV !== "production") return [];

  return (
    await getDatabase().execute<CatalogCity>(sql`
    SELECT c.slug, c.canonical_name AS name, c.state_name AS state,
           c.district_name AS district, c.realrank_status AS status
    FROM cities c
    WHERE c.catalog_status = 'AVAILABLE' AND c.source_active
      AND c.realrank_status IN ('LIVE', 'UNOPENED', 'EMPTY')
      AND (
        strpos(lower(concat_ws(' ', c.canonical_name, c.state_name, c.district_name)), ${query}) > 0
        OR EXISTS (
          SELECT 1 FROM city_aliases a WHERE a.city_id = c.id AND a.is_active
            AND strpos(a.normalized_alias, ${query}) > 0
        )
      )
    ORDER BY CASE WHEN lower(c.canonical_name) = ${query} THEN 0
                  WHEN strpos(lower(c.canonical_name), ${query}) = 1 THEN 1 ELSE 2 END,
             c.canonical_name, c.state_name, c.slug
    LIMIT 12
  `)
  ).rows;
}
