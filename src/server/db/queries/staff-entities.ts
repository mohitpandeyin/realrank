import "server-only";
import { sql } from "drizzle-orm";
import { getDatabase } from "@/server/db/client";

export type EntityDecision = "NOTE" | "REQUEST_CHANGES" | "SUSPEND" | "RESTORE";

const permission = (staffId: string) => sql`EXISTS (
  SELECT 1 FROM staff_accounts WHERE id = ${staffId}::uuid
    AND status = 'ACTIVE' AND role IN ('reviewer', 'administrator')
)`;
const fields = sql`e.id, e.public_name, e.public_slug, e.publication_status, e.moderation_status,
  e.shared_total_ranking_credit_paise::text AS rank_paise, e.updated_at::text AS updated,
  ARRAY(SELECT c.canonical_name FROM city_listings l JOIN cities c ON c.id = l.city_id
    WHERE l.entity_id = e.id AND l.unassigned_at IS NULL ORDER BY c.canonical_name) AS cities`;
type Entry = {
  id: string;
  public_name: string;
  public_slug: string;
  publication_status: string;
  moderation_status: string;
  rank_paise: string;
  updated: string;
  cities: string[];
};

export async function staffEntities(staffId: string, search: string, page: number) {
  return (
    await getDatabase().execute<Entry>(sql`
    SELECT ${fields} FROM entities e LEFT JOIN owner_accounts o ON o.id = e.owner_account_id
    WHERE ${permission(staffId)} AND (
      strpos(lower(e.public_name), lower(${search})) > 0 OR
      strpos(e.id::text, lower(${search})) > 0 OR
      strpos(e.contact_phone_e164, ${search}) > 0 OR
      strpos(o.verified_phone_e164, ${search}) > 0 OR EXISTS (
        SELECT 1 FROM city_listings l JOIN cities c ON c.id = l.city_id
        WHERE l.entity_id = e.id AND l.unassigned_at IS NULL
          AND strpos(lower(c.canonical_name), lower(${search})) > 0
      )
    ) ORDER BY e.updated_at DESC, e.id LIMIT 26 OFFSET ${(page - 1) * 25}
  `)
  ).rows;
}

export async function staffEntity(staffId: string, id: string) {
  return (
    (
      await getDatabase().execute<
        Entry & {
          owner_id: string | null;
          owner_phone: string | null;
          owner_status: string | null;
          contact_phone: string;
          description: string | null;
          categories: string[];
          coverage: { city: string; status: string; position: number | null }[];
          restorable: boolean;
        }
      >(sql`
    SELECT ${fields}, o.id AS owner_id, right(o.verified_phone_e164, 4) AS owner_phone,
      o.account_status AS owner_status, right(e.contact_phone_e164, 4) AS contact_phone,
      e.short_description AS description,
      ARRAY(SELECT d.public_name FROM entity_discovery_filters f
        JOIN discovery_filters d ON d.id = f.discovery_filter_id WHERE f.entity_id = e.id
        ORDER BY d.public_name) AS categories,
      COALESCE((SELECT json_agg(json_build_object('city', c.canonical_name, 'status', l.publication_status,
        'position', r.position) ORDER BY c.canonical_name)
        FROM city_listings l JOIN cities c ON c.id = l.city_id
        LEFT JOIN public_city_rankings r ON r.city_listing_id = l.id
        WHERE l.entity_id = e.id AND l.unassigned_at IS NULL), '[]'::json) AS coverage,
      EXISTS (SELECT 1 FROM entity_review_activity a WHERE a.entity_id = e.id AND a.action = 'SUSPEND') AS restorable
    FROM entities e LEFT JOIN owner_accounts o ON o.id = e.owner_account_id
    WHERE e.id = ${id}::uuid AND ${permission(staffId)}
  `)
    ).rows[0] ?? null
  );
}

export async function entityActivity(staffId: string, id: string) {
  return (
    await getDatabase().execute<{
      id: string;
      action: EntityDecision;
      reason: string;
      email: string;
      created: string;
    }>(sql`
    SELECT a.id, a.action, a.reason, s.email, a.created_at::text AS created
    FROM entity_review_activity a JOIN staff_accounts s ON s.id = a.staff_id
    WHERE a.entity_id = ${id}::uuid AND ${permission(staffId)}
    ORDER BY a.created_at DESC, a.id DESC
  `)
  ).rows;
}

export async function decideEntity(
  staffId: string,
  id: string,
  expected: string,
  action: EntityDecision,
  reason: string,
) {
  if (
    !reason.trim() ||
    reason.trim().length > 1000 ||
    !["NOTE", "REQUEST_CHANGES", "SUSPEND", "RESTORE"].includes(action)
  )
    return false;
  return getDatabase().transaction(async (tx) => {
    const staff =
      await tx.execute(sql`SELECT 1 FROM staff_accounts WHERE id = ${staffId}::uuid AND status = 'ACTIVE'
      AND role IN ('reviewer', 'administrator') FOR SHARE`);
    if (!staff.rows.length) return false;
    const entity = (
      await tx.execute<{ moderation_status: string; publication_status: string }>(sql`
      SELECT moderation_status, publication_status FROM entities
      WHERE id = ${id}::uuid AND updated_at = ${expected}::timestamptz FOR UPDATE
    `)
    ).rows[0];
    if (!entity) return false;
    const previous = entity.moderation_status;
    let next = previous;
    if (action === "SUSPEND") {
      if (previous !== "APPROVED" || entity.publication_status !== "PUBLISHED") return false;
      next = "RESTRICTED";
    } else if (action === "RESTORE") {
      if (previous !== "RESTRICTED" || entity.publication_status !== "PUBLISHED") return false;
      const history = await tx.execute(
        sql`SELECT 1 FROM entity_review_activity WHERE entity_id = ${id}::uuid AND action = 'SUSPEND'`,
      );
      if (!history.rows.length) return false;
      next = "APPROVED";
    }
    if (next !== previous)
      await tx.execute(sql`UPDATE entities SET moderation_status = ${next} WHERE id = ${id}::uuid`);
    await tx.execute(sql`INSERT INTO entity_review_activity (entity_id, staff_id, action, previous_status, moderation_status, reason)
      VALUES (${id}::uuid, ${staffId}::uuid, ${action}, ${previous}, ${next}, ${reason.trim()})`);
    return true;
  });
}
