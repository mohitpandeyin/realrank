import "server-only";

import { sql } from "drizzle-orm";
import { getDatabase } from "@/server/db/client";

export async function getOwnerPosition(ownerId: string, entityId: string) {
  const rows = (
    await getDatabase().execute<{
      total: string;
      city: string | null;
      slug: string | null;
      position: string | null;
      highest_other: string | null;
    }>(sql`
    SELECT e.shared_total_ranking_credit_paise AS total, c.canonical_name AS city, c.slug, r.position,
           (SELECT max(other.shared_total_ranking_credit_paise) FROM public_city_rankings other
            WHERE other.city_id = c.id AND other.entity_id <> e.id) AS highest_other
    FROM entities e
    LEFT JOIN city_listings l ON l.entity_id = e.id AND l.unassigned_at IS NULL AND l.publication_status = 'PUBLISHED'
    LEFT JOIN cities c ON c.id = l.city_id
    LEFT JOIN public_city_rankings r ON r.city_listing_id = l.id
    WHERE e.id = ${entityId}::uuid AND e.owner_account_id = ${ownerId}::uuid
    ORDER BY c.canonical_name, c.slug
  `)
  ).rows;
  const total = rows[0]?.total ?? "0";
  return {
    total,
    cities: rows
      .filter((row) => row.city !== null)
      .map((row) => {
        const difference = BigInt(row.highest_other ?? "0") - BigInt(total);
        const amount = difference / 100n + 1n;
        return { ...row, firstAmount: amount > 10n ? String(amount) : "10" };
      }),
  };
}

export async function getPublicPosition(entityId: string) {
  const rows = (
    await getDatabase().execute<{
      total: string;
      city: string;
      slug: string;
      position: string;
    }>(sql`
 SELECT e.shared_total_ranking_credit_paise::text AS total,c.canonical_name AS city,c.slug,r.position::text
 FROM public_city_rankings r JOIN entities e ON e.id=r.entity_id JOIN cities c ON c.id=r.city_id
 WHERE e.id=${entityId}::uuid AND c.realrank_status='LIVE' ORDER BY c.canonical_name,c.slug
 `)
  ).rows;
  return { total: rows[0]?.total ?? "0", cities: rows };
}
