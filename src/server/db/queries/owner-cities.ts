import "server-only";

import { sql } from "drizzle-orm";
import { getDatabase } from "@/server/db/client";

export async function ownerCityChoices(ownerId: string, entityId: string) {
  const db = getDatabase();
  const [usage, cities, listings] = await Promise.all([
    db.execute<{ count: number; vacant_paid: number }>(sql`
      SELECT count(*) FILTER (WHERE l.id IS NOT NULL AND s.entitlement_source = 'INCLUDED')::int AS count,
             count(*) FILTER (WHERE l.id IS NULL AND s.entitlement_source = 'PAID')::int AS vacant_paid
      FROM city_slots s JOIN entities e ON e.id = s.entity_id
      LEFT JOIN city_listings l ON l.city_slot_id = s.id AND l.unassigned_at IS NULL
      WHERE e.owner_account_id = ${ownerId}::uuid AND e.id = ${entityId}::uuid
    `),
    db.execute<{ id: string; name: string; state: string }>(sql`
      SELECT c.id, c.canonical_name AS name, c.state_name AS state
      FROM cities c JOIN entities e ON e.id = ${entityId}::uuid
      WHERE e.owner_account_id = ${ownerId}::uuid AND c.realrank_status = 'LIVE' AND c.catalog_status = 'AVAILABLE' AND c.source_active
        AND NOT EXISTS (
          SELECT 1 FROM city_listings l WHERE l.entity_id = e.id AND l.city_id = c.id AND l.unassigned_at IS NULL
        )
      ORDER BY c.canonical_name, c.state_name, c.id
    `),
    db.execute<{ id: string; name: string; slot: number }>(sql`
      SELECT l.id, c.canonical_name AS name, s.slot_number AS slot
      FROM city_listings l JOIN entities e ON e.id = l.entity_id JOIN cities c ON c.id = l.city_id
      JOIN city_slots s ON s.id = l.city_slot_id
      WHERE l.entity_id = ${entityId}::uuid AND e.owner_account_id = ${ownerId}::uuid
        AND l.unassigned_at IS NULL AND l.publication_status = 'PUBLISHED'
      ORDER BY s.slot_number
    `),
  ]);
  return {
    listings: listings.rows,
    used: usage.rows[0]?.count ?? 0,
    vacantPaid: usage.rows[0]?.vacant_paid ?? 0,
    cities: cities.rows,
  };
}

export async function assignAvailableCity(ownerId: string, entityId: string, cityId: string) {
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
      SELECT 1 FROM cities WHERE id = ${cityId}::uuid AND realrank_status = 'LIVE' AND catalog_status = 'AVAILABLE' AND source_active FOR SHARE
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
      FROM city_slots s WHERE s.entity_id = ${entityId}::uuid
        AND NOT EXISTS (SELECT 1 FROM city_listings l WHERE l.city_slot_id = s.id AND l.unassigned_at IS NULL)
      ORDER BY s.slot_number LIMIT 1
      RETURNING id
    `);
    return assigned.rows.length ? null : "All available city slots are in use.";
  });
}

export async function replaceOwnerCity(
  ownerId: string,
  entityId: string,
  listingId: string,
  cityId: string,
) {
  return getDatabase().transaction(async (tx) => {
    const entity = await tx.execute(sql`
      SELECT 1 FROM entities WHERE id = ${entityId}::uuid AND owner_account_id = ${ownerId}::uuid
        AND publication_status = 'PUBLISHED' AND moderation_status = 'APPROVED' FOR UPDATE
    `);
    if (!entity.rows.length) return "Your entity must be approved before changing its city.";

    const listing = (
      await tx.execute<{
        city_slot_id: string;
        city_id: string;
        unassigned_at: Date | null;
        publication_status: string;
      }>(sql`
      SELECT city_slot_id, city_id, unassigned_at, publication_status FROM city_listings
      WHERE id = ${listingId}::uuid AND entity_id = ${entityId}::uuid FOR UPDATE
    `)
    ).rows[0];
    if (!listing) return "This city slot is no longer available to change.";
    if (listing.unassigned_at) {
      const replay = await tx.execute(sql`
        SELECT 1 FROM city_reassignment_events a
        JOIN city_listings l ON l.id = a.replacement_listing_id
        WHERE a.previous_listing_id = ${listingId}::uuid AND l.city_id = ${cityId}::uuid AND l.unassigned_at IS NULL
      `);
      return replay.rows.length
        ? null
        : "This city slot has already changed. Refresh and try again.";
    }
    if (listing.publication_status !== "PUBLISHED")
      return "This city slot is no longer available to change.";
    if (listing.city_id === cityId) return null;
    const available = await tx.execute(sql`
      SELECT 1 FROM cities c WHERE c.id = ${cityId}::uuid AND c.realrank_status = 'LIVE' AND c.catalog_status = 'AVAILABLE' AND c.source_active
        AND NOT EXISTS (SELECT 1 FROM city_listings l WHERE l.entity_id = ${entityId}::uuid AND l.city_id = c.id AND l.unassigned_at IS NULL)
      FOR SHARE OF c
    `);
    if (!available.rows.length) return "Choose another live city that you haven’t added.";
    const linked = await tx.execute(sql`
      SELECT 1 FROM portfolio_item_cities pc JOIN portfolio_items p ON p.id = pc.portfolio_item_id
      WHERE p.entity_id = ${entityId}::uuid AND pc.city_id = ${listing.city_id}::uuid
        AND p.publication_status NOT IN ('ARCHIVED', 'WITHDRAWN') LIMIT 1
    `);
    if (linked.rows.length)
      return "Update the city on linked Portfolio items before changing this slot.";

    await tx.execute(sql`
      UPDATE city_listings SET unassigned_at = now(), publication_status = 'UNPUBLISHED'
      WHERE id = ${listingId}::uuid
    `);
    const next = (
      await tx.execute<{ id: string }>(sql`
      INSERT INTO city_listings (entity_id, city_slot_id, city_id, activated_at, publication_status)
      VALUES (${entityId}::uuid, ${listing.city_slot_id}::uuid, ${cityId}::uuid, now(), 'PUBLISHED')
      RETURNING id
    `)
    ).rows[0];
    await tx.execute(sql`
      INSERT INTO city_reassignment_events (owner_account_id, previous_listing_id, replacement_listing_id)
      VALUES (${ownerId}::uuid, ${listingId}::uuid, ${next.id}::uuid)
    `);
    return null;
  });
}
