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
  revision: boolean;
};

const reviewFields = sql`p.id, p.title, e.public_name AS entity_name,
  (SELECT c.canonical_name FROM portfolio_item_cities pc JOIN cities c ON c.id = pc.city_id
    WHERE pc.portfolio_item_id = p.id AND pc.is_primary) AS city,
  p.submitted_for_review_at::text AS submitted, p.revision_of_id IS NOT NULL AS revision`;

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
      photoPlan: string[] | null;
      removedPhotos: number;
      originalSlug: string | null;
      entitySlug: string;
      category: string | null;
      propertyType: string | null;
      configuration: string | null;
      area: string | null;
      areaUnit: string | null;
      landUses: string[];
    }
  >(sql`
    SELECT ${reviewFields}, p.description, p.locality, p.price_amount_paise AS price,
      p.price_context, p.listing_purpose AS purpose,
      e.public_slug AS "entitySlug",
      p.revision_photo_plan AS "photoPlan",
      (SELECT count(*)::int FROM portfolio_item_media m WHERE m.portfolio_item_id = p.revision_of_id
        AND m.moderation_status = 'APPROVED' AND NOT (m.id = ANY(p.revision_photo_plan))) AS "removedPhotos",
      (SELECT public_slug FROM portfolio_items WHERE id = p.revision_of_id) AS "originalSlug",
      (SELECT public_name FROM categories WHERE id = p.primary_category_id) AS category,
      (SELECT public_name FROM property_types WHERE id = p.property_type_id) AS "propertyType",
      (p.residential_room_count::text || p.residential_configuration_kind ||
        CASE WHEN p.residential_room_count_plus THEN '+' ELSE '' END) AS configuration,
      p.original_area_value AS area, p.original_area_unit AS "areaUnit",
      ARRAY(SELECT lu.public_name FROM portfolio_item_land_uses u JOIN land_use_types lu
        ON lu.id = u.land_use_type_id WHERE u.portfolio_item_id = p.id ORDER BY lu.display_order) AS "landUses",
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
    const project = await tx.execute<{ revision_of_id: string | null }>(sql`
      SELECT p.revision_of_id FROM portfolio_items p
      WHERE p.id = ${projectId}::uuid AND ${pending}
        AND p.submitted_for_review_at = ${submitted}::timestamptz FOR UPDATE OF p
    `);
    if (!project.rows.length) return false;
    await tx.execute(sql`SELECT set_config('realrank.portfolio_reviewer', ${staffId}, true)`);
    if (project.rows[0].revision_of_id && decision === "APPROVE") {
      await tx.execute(
        sql`SELECT rr_approve_portfolio_revision(${projectId}::uuid, ${reason}, ${selection})`,
      );
    } else {
      await tx.execute(
        sql`SELECT rr_review_portfolio_item(${projectId}::uuid, ${decision}, ${reason}, ${selection})`,
      );
    }
    return true;
  });
}
