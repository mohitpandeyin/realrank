import "server-only";

import { sql } from "drizzle-orm";
import { getDatabase } from "@/server/db/client";

export async function ownerCityChoices(ownerId: string, entityId: string) {
  const db = getDatabase();
  const [usage, cities] = await Promise.all([
    db.execute<{ count: number }>(sql`
      SELECT count(*)::int AS count FROM city_listings l
      JOIN city_slots s ON s.id = l.city_slot_id JOIN entities e ON e.id = l.entity_id
      WHERE e.owner_account_id = ${ownerId}::uuid AND e.id = ${entityId}::uuid
        AND l.unassigned_at IS NULL AND s.entitlement_source = 'INCLUDED'
    `),
    db.execute<{ id: string; name: string; state: string }>(sql`
      SELECT c.id, c.canonical_name AS name, c.state_name AS state
      FROM cities c JOIN entities e ON e.id = ${entityId}::uuid
      WHERE e.owner_account_id = ${ownerId}::uuid AND c.realrank_status = 'LIVE'
        AND NOT EXISTS (
          SELECT 1 FROM city_listings l WHERE l.entity_id = e.id AND l.city_id = c.id AND l.unassigned_at IS NULL
        )
      ORDER BY c.canonical_name, c.state_name, c.id
    `),
  ]);
  return { used: usage.rows[0]?.count ?? 0, cities: cities.rows };
}

export async function addIncludedCity(ownerId: string, entityId: string, cityId: string) {
  return getDatabase().transaction(async (tx) => {
    // Serializes capacity checks and retries for this entity.
    const eligible = await tx.execute(sql`
      SELECT 1 FROM entities WHERE id = ${entityId}::uuid AND owner_account_id = ${ownerId}::uuid
        AND publication_status = 'PUBLISHED' AND moderation_status = 'APPROVED'
      FOR UPDATE
    `);
    if (!eligible.rows.length) return "Your entity must be approved before adding a city.";

    const current = (
      await tx.execute<{ status: string }>(sql`
      SELECT publication_status AS status FROM city_listings
      WHERE entity_id = ${entityId}::uuid AND city_id = ${cityId}::uuid AND unassigned_at IS NULL
    `)
    ).rows[0];
    if (current)
      return current.status === "PUBLISHED"
        ? null
        : "This city already has a listing for your entity.";

    const city = await tx.execute(sql`
      SELECT 1 FROM cities WHERE id = ${cityId}::uuid AND realrank_status = 'LIVE' FOR SHARE
    `);
    if (!city.rows.length) return "Choose a city with a live index.";

    await tx.execute(sql`
      INSERT INTO city_slots (entity_id, slot_number, entitlement_source)
      SELECT ${entityId}::uuid, slot_number, 'INCLUDED' FROM generate_series(1, 3) AS slot_number
      ON CONFLICT (entity_id, slot_number) DO NOTHING
    `);
    const assigned = await tx.execute(sql`
      INSERT INTO city_listings (entity_id, city_slot_id, city_id, activated_at, publication_status)
      SELECT ${entityId}::uuid, s.id, ${cityId}::uuid, now(), 'PUBLISHED'
      FROM city_slots s WHERE s.entity_id = ${entityId}::uuid AND s.entitlement_source = 'INCLUDED'
        AND NOT EXISTS (SELECT 1 FROM city_listings l WHERE l.city_slot_id = s.id AND l.unassigned_at IS NULL)
      ORDER BY s.slot_number LIMIT 1
      RETURNING id
    `);
    return assigned.rows.length ? null : "All three included city slots are in use.";
  });
}
