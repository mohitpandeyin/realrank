import "server-only";

import { sql } from "drizzle-orm";
import { getDatabase } from "@/server/db/client";

const published = sql`e.publication_status = 'PUBLISHED' AND e.moderation_status = 'APPROVED'`;
const fields = sql`
  SELECT e.id, e.public_name AS name, e.public_slug AS slug, e.short_description AS description,
    e.logo_object_key, e.contact_phone_e164 AS phone, e.contact_method AS method,
    e.contact_phone_verified_at IS NOT NULL AS verified, (${published}) AS published,
    ARRAY(SELECT f.public_name FROM entity_discovery_filters d JOIN discovery_filters f
      ON f.id = d.discovery_filter_id WHERE d.entity_id = e.id AND f.is_active
      ORDER BY f.display_group = 'MORE', f.display_order) AS categories,
    ARRAY(SELECT f.id FROM entity_discovery_filters d JOIN discovery_filters f
      ON f.id = d.discovery_filter_id WHERE d.entity_id = e.id AND f.is_active) AS category_ids
  FROM entities e`;

type Profile = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo_object_key: string | null;
  phone: string;
  method: "CALL" | "WHATSAPP";
  verified: boolean;
  published: boolean;
  categories: string[];
  category_ids: string[];
};

export async function publicProfile(slug: string) {
  const result = await getDatabase().execute<Profile>(sql`
    ${fields} WHERE e.public_slug = ${slug} AND ${published}
  `);
  return result.rows[0];
}

export async function indexableProfileSlugs() {
  return (
    await getDatabase().execute<{ slug: string; updated: string }>(sql`
    SELECT e.public_slug AS slug,e.updated_at::text AS updated FROM entities e
    WHERE ${published} AND e.contact_phone_verified_at IS NOT NULL
      AND nullif(btrim(e.short_description), '') IS NOT NULL
    ORDER BY e.public_slug LIMIT 45000
  `)
  ).rows;
}

export async function ownerProfiles(ownerId: string) {
  const result = await getDatabase().execute<Profile>(sql`
    ${fields} WHERE e.owner_account_id = ${ownerId}::uuid
    ORDER BY e.created_at DESC, e.id
  `);
  return result.rows;
}

export async function profileCategories() {
  return (
    await getDatabase().execute<{ id: string; name: string }>(sql`
    SELECT id, public_name AS name FROM discovery_filters WHERE is_active
    ORDER BY display_group = 'MORE', display_order
  `)
  ).rows;
}

export async function ownsProfile(ownerId: string, id: string) {
  const result = await getDatabase().execute(sql`
    SELECT 1 FROM entities WHERE id = ${id}::uuid AND owner_account_id = ${ownerId}::uuid
  `);
  return result.rows.length > 0;
}

export async function canReadProfilePhoto(id: string, key: string, ownerId?: string) {
  const result = await getDatabase().execute(sql`
    SELECT 1 FROM entities e WHERE e.id = ${id}::uuid AND e.logo_object_key = ${key}
      AND ((${published}) OR e.owner_account_id = ${ownerId ?? null}::uuid)
  `);
  return result.rows.length > 0;
}

export async function saveOwnerProfile(
  ownerId: string,
  id: string,
  { name, description, categories }: { name: string; description: string; categories: string[] },
  photoKey?: string | null,
) {
  return getDatabase().transaction(async (tx) => {
    const entity = await tx.execute<{ slug: string; logo_object_key: string | null }>(sql`
      SELECT public_slug AS slug, logo_object_key FROM entities WHERE id = ${id}::uuid
        AND owner_account_id = ${ownerId}::uuid FOR UPDATE
    `);
    const profile = entity.rows[0];
    if (!profile) return { error: "You don’t have access to edit this profile." } as const;

    const ids = sql`ARRAY[${sql.join(
      categories.map((value) => sql`${value}::uuid`),
      sql`, `,
    )}]`;
    const active = await tx.execute<{ id: string }>(sql`
      SELECT id FROM discovery_filters WHERE id = ANY(${ids}) AND is_active FOR SHARE
    `);
    if (active.rows.length !== categories.length) {
      return { error: "Choose categories from the current list." } as const;
    }

    await tx.execute(sql`
      UPDATE entities SET public_name = ${name}, short_description = ${description || null}
      ${photoKey === undefined ? sql`` : sql`, logo_object_key = ${photoKey}`}
      WHERE id = ${id}::uuid
    `);
    await tx.execute(sql`
      DELETE FROM entity_discovery_filters
      WHERE entity_id = ${id}::uuid AND NOT (discovery_filter_id = ANY(${ids}))
    `);
    await tx.execute(sql`
      INSERT INTO entity_discovery_filters (entity_id, discovery_filter_id)
      SELECT ${id}::uuid, category_id FROM unnest(${ids}) AS selected(category_id)
      ON CONFLICT (entity_id, discovery_filter_id) DO NOTHING
    `);
    return {
      slug: profile.slug,
      ...(photoKey === undefined ? {} : { previousPhotoKey: profile.logo_object_key }),
    } as const;
  });
}

// Keep the historical staging acceptance entry in the audit log but out of the owner view.
export async function ownerEntityReview(ownerId: string, entityId: string) {
  return (
    (
      await getDatabase().execute<{ moderation_status: string; request: string | null }>(sql`
    SELECT e.moderation_status,
      (SELECT a.reason FROM entity_review_activity a WHERE a.entity_id = e.id AND a.action = 'REQUEST_CHANGES'
        AND NOT (e.public_slug LIKE 'test-realty-%'
          AND a.reason = 'Staging QA — owner change request acceptance; no action needed.')
        ORDER BY a.created_at DESC, a.id DESC LIMIT 1) AS request
    FROM entities e WHERE e.id = ${entityId}::uuid AND e.owner_account_id = ${ownerId}::uuid
  `)
    ).rows[0] ?? null
  );
}
