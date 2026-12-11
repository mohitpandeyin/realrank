import "server-only";

import { sql } from "drizzle-orm";
import { getDatabase } from "@/server/db/client";

export type CatalogDecision = "AVAILABLE" | "REVIEW" | "BLOCKED";
const permission = (staffId: string) => sql`EXISTS (
  SELECT 1 FROM staff_accounts WHERE id = ${staffId}::uuid
    AND status = 'ACTIVE' AND role IN ('reviewer', 'administrator')
)`;
const fields = sql`c.id, c.canonical_name AS name, c.state_name AS state,
  c.district_name AS district, c.slug, c.catalog_status, c.realrank_status,
  c.source_active, c.updated_at::text AS updated,
  (SELECT count(*)::int FROM public_city_rankings r WHERE r.city_id = c.id) AS ranked`;
type City = {
  id: string;
  name: string;
  state: string;
  district: string | null;
  slug: string;
  catalog_status: string;
  realrank_status: string;
  source_active: boolean;
  updated: string;
  ranked: number;
};

export async function staffCities(staffId: string, search: string, page: number) {
  return (
    await getDatabase().execute<City>(sql`
    SELECT ${fields} FROM cities c WHERE ${permission(staffId)}
      AND (strpos(lower(concat_ws(' ', c.canonical_name, c.state_name, c.district_name, c.slug, c.id)), lower(${search})) > 0
      OR EXISTS (SELECT 1 FROM city_aliases a WHERE a.city_id=c.id AND strpos(lower(a.alias),lower(${search})) > 0))
    ORDER BY (c.catalog_status='REVIEW') DESC, c.canonical_name, c.id
    LIMIT 26 OFFSET ${(page - 1) * 25}
  `)
  ).rows;
}

export async function staffCity(staffId: string, id: string) {
  return (
    (
      await getDatabase().execute<
        City & {
          aliases: string[];
          sources: { source: string; code: string }[];
        }
      >(sql`
    SELECT ${fields},
      ARRAY(SELECT alias FROM city_aliases WHERE city_id=c.id AND is_active ORDER BY alias) AS aliases,
      COALESCE((SELECT json_agg(json_build_object('source',source,'code',external_code) ORDER BY source,external_code)
        FROM city_external_refs WHERE city_id=c.id),'[]'::json) AS sources
    FROM cities c WHERE c.id=${id}::uuid AND ${permission(staffId)}
  `)
    ).rows[0] ?? null
  );
}

export async function cityActivity(staffId: string, id: string) {
  return (
    await getDatabase().execute<{
      id: string;
      previous_status: string;
      catalog_status: string;
      reason: string;
      email: string;
      created: string;
    }>(sql`
    SELECT a.id,a.previous_status,a.catalog_status,a.reason,s.email,a.created_at::text AS created
    FROM city_review_activity a JOIN staff_accounts s ON s.id=a.staff_id
    WHERE a.city_id=${id}::uuid AND ${permission(staffId)} ORDER BY a.created_at DESC,a.id DESC
  `)
  ).rows;
}

export async function decideCity(
  staffId: string,
  id: string,
  expected: string,
  decision: CatalogDecision,
  reason: string,
) {
  if (
    !reason.trim() ||
    reason.trim().length > 1000 ||
    !["AVAILABLE", "REVIEW", "BLOCKED"].includes(decision)
  )
    return false;
  return getDatabase().transaction(async (tx) => {
    if (
      !(
        await tx.execute(
          sql`SELECT 1 FROM staff_accounts WHERE id=${staffId}::uuid AND status='ACTIVE' AND role IN ('reviewer','administrator') FOR SHARE`,
        )
      ).rows.length
    )
      return false;
    const city = (
      await tx.execute<{
        catalog_status: string;
        source_active: boolean;
        realrank_status: string;
      }>(sql`
      SELECT catalog_status,source_active,realrank_status FROM cities
      WHERE id=${id}::uuid AND updated_at=${expected}::timestamptz FOR UPDATE
    `)
    ).rows[0];
    if (
      !city ||
      city.catalog_status === "RETIRED" ||
      (decision === "AVAILABLE" && !city.source_active)
    )
      return false;
    // A payment already issued for opening a city must have a chance to fulfill atomically.
    if (
      decision !== "AVAILABLE" &&
      city.realrank_status !== "LIVE" &&
      (
        await tx.execute(sql`
      SELECT 1 FROM pending_checkouts WHERE requested_city_id=${id}::uuid AND city_opening_requested
        AND status IN ('CREATED','ORDERED','PAYMENT_PENDING') LIMIT 1
    `)
      ).rows.length
    )
      return false;
    await tx.execute(
      sql`UPDATE cities SET catalog_status=${decision},last_reviewed_at=now() WHERE id=${id}::uuid`,
    );
    await tx.execute(sql`INSERT INTO city_review_activity(city_id,staff_id,previous_status,catalog_status,reason)
      VALUES (${id}::uuid,${staffId}::uuid,${city.catalog_status},${decision},${reason.trim()})`);
    return true;
  });
}
