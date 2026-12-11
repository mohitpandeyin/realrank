import "server-only";

import { sql } from "drizzle-orm";

import { getDatabase } from "@/server/db/client";

export type ProjectDecision = "APPROVE" | "RETURN";

const pending = sql`p.publication_status = 'DRAFT' AND p.moderation_status = 'PENDING'
  AND p.submitted_for_review_at IS NOT NULL`;

function permitted(staffId: string) {
  return sql`EXISTS (
    SELECT 1 FROM staff_accounts s WHERE s.id = ${staffId}::uuid
      AND s.status = 'ACTIVE' AND s.role IN ('reviewer', 'administrator')
  )`;
}

type QueueEntry = {
  id: string;
  title: string;
  entity_name: string;
  city: string | null;
  submitted: string;
};

const reviewFields = sql`p.id, p.title, e.public_name AS entity_name,
  (SELECT c.canonical_name FROM portfolio_item_cities pc JOIN cities c ON c.id = pc.city_id
    WHERE pc.portfolio_item_id = p.id AND pc.is_primary) AS city,
  p.submitted_for_review_at::text AS submitted`;

export async function projectsAwaitingReview(staffId: string) {
  const result = await getDatabase().execute<QueueEntry>(sql`
    SELECT ${reviewFields}
    FROM portfolio_items p JOIN entities e ON e.id = p.entity_id
    WHERE ${pending} AND ${permitted(staffId)}
    ORDER BY p.submitted_for_review_at, p.id LIMIT 50
  `);
  return result.rows;
}

export async function projectForReview(staffId: string, projectId: string) {
  const result = await getDatabase().execute<
    QueueEntry & {
      description: string | null;
      locality: string | null;
      price: string | null;
      price_context: string | null;
      purpose: string | null;
      photos: string[];
    }
  >(sql`
    SELECT ${reviewFields}, p.description, p.locality, p.price_amount_paise AS price,
      p.price_context, p.listing_purpose AS purpose,
      ARRAY(SELECT m.id FROM portfolio_item_media m
        WHERE m.portfolio_item_id = p.id AND m.moderation_status IN ('PENDING', 'APPROVED')
          AND m.storage_object_key LIKE 'portfolio/%'
        ORDER BY m.display_order, m.id) AS photos
    FROM portfolio_items p JOIN entities e ON e.id = p.entity_id
    WHERE p.id = ${projectId}::uuid AND ${pending} AND ${permitted(staffId)}
  `);
  return result.rows[0] ?? null;
}

export async function photoForReview(staffId: string, photoId: string) {
  const result = await getDatabase().execute<{ object_key: string }>(sql`
    SELECT m.storage_object_key AS object_key
    FROM portfolio_item_media m JOIN portfolio_items p ON p.id = m.portfolio_item_id
    WHERE m.id = ${photoId}::uuid AND m.storage_object_key LIKE 'portfolio/%'
      AND m.moderation_status IN ('PENDING', 'APPROVED')
      AND ${pending} AND ${permitted(staffId)}
  `);
  return result.rows[0]?.object_key ?? null;
}

export async function decideProjectReview(
  staffId: string,
  projectId: string,
  submitted: string,
  decision: ProjectDecision,
  reason: string,
  photos: string[],
) {
  const selection = sql`ARRAY[${sql.join(
    photos.map((id) => sql`${id}`),
    sql`, `,
  )}]::uuid[]`;
  return getDatabase().transaction(async (tx) => {
    const staff = await tx.execute(sql`
      SELECT 1 FROM staff_accounts WHERE id = ${staffId}::uuid AND status = 'ACTIVE'
        AND role IN ('reviewer', 'administrator') FOR SHARE
    `);
    if (!staff.rows.length) return false;

    // Follow the same lock order as the database's publication workflow.
    await tx.execute(sql`
      SELECT e.id FROM entities e JOIN portfolio_items p ON p.entity_id = e.id
      WHERE p.id = ${projectId}::uuid FOR SHARE OF e
    `);
    const project = await tx.execute(sql`
      SELECT p.id FROM portfolio_items p
      WHERE p.id = ${projectId}::uuid AND ${pending}
        AND p.submitted_for_review_at = ${submitted}::timestamptz FOR UPDATE OF p
    `);
    if (!project.rows.length) return false;
    await tx.execute(sql`SELECT set_config('realrank.portfolio_reviewer', ${staffId}, true)`);
    await tx.execute(sql`
      SELECT rr_review_portfolio_item(${projectId}::uuid, ${decision}, ${reason}, ${selection})
    `);
    return true;
  });
}
