import "server-only";

import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { allowedPurposes, allowedUnits, type PortfolioOptions } from "@/features/portfolio/details";
import type { PreparedProjectPhoto, ProjectPhotoPlan } from "@/features/portfolio/photo-plan";
import { getDatabase } from "@/server/db/client";

const published = sql`
  pi.publication_status = 'PUBLISHED' AND pi.moderation_status = 'APPROVED'
  AND e.publication_status = 'PUBLISHED' AND e.moderation_status = 'APPROVED'`;

const editablePhotoIds = sql`coalesce(pi.revision_photo_plan, ARRAY(
  SELECT m.id FROM portfolio_item_media m
  WHERE ((m.portfolio_item_id = pi.id AND m.moderation_status IN ('PENDING', 'APPROVED'))
    OR (m.portfolio_item_id = pi.revision_of_id AND m.moderation_status = 'APPROVED'))
  ORDER BY (m.portfolio_item_id = pi.revision_of_id) DESC NULLS LAST,
    (m.media_role = 'COVER') DESC, m.display_order
))`;

const uuidList = (ids: string[]) =>
  sql`ARRAY[${sql.join(
    ids.map((id) => sql`${id}::uuid`),
    sql`, `,
  )}]::uuid[]`;

export class ProjectPhotoConflict extends Error {}

const fields = (ownerView = false) => sql`
  SELECT pi.id, pi.public_slug AS slug, pi.title, pi.description, pi.locality,
    pi.price_amount_paise AS price, pi.price_context AS price_context, pi.last_updated_at::text AS updated,
    pi.primary_category_id AS "categoryId", pi.property_type_id AS "typeId",
    (SELECT code FROM categories WHERE id = pi.primary_category_id) AS "categoryCode",
    pi.featured_order AS "featuredOrder",
    ${ownerView ? sql`pi.revision_of_id` : sql`NULL`} AS "revisionOfId",
    ${ownerView ? editablePhotoIds : sql`ARRAY[]::uuid[]`} AS "editorPhotoIds",
    (SELECT public_name FROM categories WHERE id = pi.primary_category_id) AS "categoryName",
    (SELECT public_name FROM property_types WHERE id = pi.property_type_id) AS "typeName",
    (pi.residential_room_count::text || pi.residential_configuration_kind ||
      CASE WHEN pi.residential_room_count_plus THEN '+' ELSE '' END) AS configuration,
    ARRAY(SELECT land_use_type_id FROM portfolio_item_land_uses WHERE portfolio_item_id = pi.id) AS "landUseIds",
    ARRAY(SELECT lu.public_name FROM portfolio_item_land_uses u JOIN land_use_types lu ON lu.id = u.land_use_type_id
      WHERE u.portfolio_item_id = pi.id ORDER BY lu.display_order) AS "landUseNames",
    pi.listing_purpose AS purpose, pi.original_area_value AS area, pi.original_area_unit AS "areaUnit",
    (SELECT city_id FROM portfolio_item_cities WHERE portfolio_item_id = pi.id AND is_primary) AS "cityId",
    pi.submitted_for_review_at IS NOT NULL AS submitted,
    ${
      ownerView
        ? sql`(SELECT CASE WHEN r.decision = 'RETURN' THEN r.reason END FROM portfolio_review_decisions r
      WHERE r.portfolio_item_id = pi.id ORDER BY r.created_at DESC, r.id DESC LIMIT 1)`
        : sql`NULL`
    } AS "reviewNote",
    pi.publication_status AS status, pi.moderation_status AS moderation,
    (${published}) AS live,
    ARRAY(SELECT m.id FROM portfolio_item_media m WHERE m.portfolio_item_id = pi.id
      AND m.storage_object_key LIKE 'portfolio/%'
      AND (m.moderation_status = 'APPROVED' OR (${ownerView} AND m.moderation_status = 'PENDING'))
      ORDER BY (m.media_role = 'COVER') DESC, m.display_order) AS "photoIds",
    (SELECT string_agg(c.canonical_name, ', ' ORDER BY pc.is_primary DESC, c.canonical_name)
      FROM portfolio_item_cities pc JOIN cities c ON c.id = pc.city_id
      WHERE pc.portfolio_item_id = pi.id) AS cities
  FROM portfolio_items pi JOIN entities e ON e.id = pi.entity_id`;

export type PortfolioItem = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  locality: string | null;
  price: string | null;
  price_context: string | null;
  updated?: string;
  status: string;
  moderation: string;
  cities: string | null;
  live: boolean;
  photoIds: string[];
  submitted: boolean;
  reviewNote: string | null;
  configuration: string | null;
  landUseIds: string[];
  landUseNames: string[];
  categoryName: string | null;
  categoryCode: string | null;
  featuredOrder: number | null;
  revisionOfId: string | null;
  editorPhotoIds: string[];
  typeName: string | null;
  categoryId: string | null;
  typeId: string | null;
  purpose: string | null;
  area: string | null;
  areaUnit: string | null;
  cityId: string | null;
};

export async function publicPortfolio(entityId: string) {
  return (
    await getDatabase().execute<PortfolioItem>(sql`
    ${fields()} WHERE e.id = ${entityId}::uuid AND ${published}
    ORDER BY pi.featured_order NULLS LAST, pi.published_at DESC, pi.id
  `)
  ).rows;
}

export async function publicPortfolioItem(entitySlug: string, itemSlug: string) {
  return (
    await getDatabase().execute<PortfolioItem>(sql`
    ${fields()} WHERE e.public_slug = ${entitySlug} AND pi.public_slug = ${itemSlug} AND ${published}
  `)
  ).rows[0];
}

export async function ownerPortfolio(ownerId: string, entityId: string) {
  return (
    await getDatabase().execute<PortfolioItem>(sql`
    ${fields(true)} WHERE e.owner_account_id = ${ownerId}::uuid AND e.id = ${entityId}::uuid
      AND pi.publication_status NOT IN ('ARCHIVED', 'WITHDRAWN')
    ORDER BY pi.featured_order NULLS LAST, coalesce(pi.published_at, pi.last_updated_at) DESC, pi.id
  `)
  ).rows;
}

export async function portfolioOptions(
  ownerId: string,
  entityId: string,
): Promise<PortfolioOptions> {
  const db = getDatabase();
  const [cities, categories, types, landUses] = await Promise.all([
    db.execute<PortfolioOptions["cities"][number]>(sql`
      SELECT c.id, c.canonical_name AS name FROM city_listings l
      JOIN entities e ON e.id = l.entity_id JOIN cities c ON c.id = l.city_id
      WHERE e.id = ${entityId}::uuid AND e.owner_account_id = ${ownerId}::uuid
        AND l.publication_status = 'PUBLISHED' AND l.unassigned_at IS NULL
      ORDER BY c.canonical_name
    `),
    db.execute<PortfolioOptions["categories"][number]>(sql`
      SELECT id, public_name AS name, code FROM categories WHERE is_active ORDER BY display_order
    `),
    db.execute<PortfolioOptions["types"][number]>(sql`
      SELECT id, public_name AS name, category_id AS "categoryId", code, supports_configuration AS "supportsConfiguration" FROM property_types
      WHERE is_active ORDER BY display_order
    `),
    db.execute<PortfolioOptions["landUses"][number]>(sql`
      SELECT id, public_name AS name FROM land_use_types WHERE is_active ORDER BY display_order
    `),
  ]);
  return {
    landUses: landUses.rows,
    cities: cities.rows,
    categories: categories.rows,
    types: types.rows,
  };
}

export async function savePortfolioDraft(
  ownerId: string,
  input: {
    entityId: string;
    id: string;
    title: string;
    description: string;
    locality: string;
    price: number | null;
    cityId: string | null;
    categoryId: string | null;
    typeId: string | null;
    purpose: string | null;
    area: string | null;
    areaUnit: string;
    configuration: string;
    landUseIds: string[];
  },
  gallery?: ProjectPhotoPlan & { prepared: PreparedProjectPhoto[] },
) {
  const slug = input.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80)
    .replace(/-$/, "");
  return getDatabase().transaction(async (tx) => {
    const owned = await tx.execute(sql`
      SELECT 1 FROM entities WHERE id = ${input.entityId}::uuid AND owner_account_id = ${ownerId}::uuid
      FOR UPDATE
    `);
    if (!owned.rows.length) return "This listing is no longer available to edit.";

    if (input.cityId) {
      const city = await tx.execute(sql`
        SELECT 1 FROM city_listings WHERE entity_id = ${input.entityId}::uuid AND city_id = ${input.cityId}::uuid
          AND publication_status = 'PUBLISHED' AND unassigned_at IS NULL FOR SHARE
      `);
      if (!city.rows.length) return "Choose an active city for this listing.";
    }

    const category =
      input.categoryId &&
      (
        await tx.execute<{ code: string }>(sql`
      SELECT code FROM categories WHERE id = ${input.categoryId}::uuid AND is_active FOR SHARE
    `)
      ).rows[0];
    if (input.categoryId && !category) return "Choose an available property category.";
    const code = category ? category.code : undefined;
    const type =
      input.typeId &&
      (
        await tx.execute<{ code: string; supports_configuration: boolean }>(sql`
      SELECT code, supports_configuration FROM property_types WHERE id = ${input.typeId}::uuid AND category_id = ${input.categoryId}::uuid
        AND is_active FOR SHARE
    `)
      ).rows[0];
    if (input.typeId && !type) return "Choose a property type from the selected category.";
    if (input.configuration && !(code === "RESIDENTIAL" && type && type.supports_configuration))
      return "Choose a supported residential property type for the room configuration.";
    if (input.landUseIds.length && !(code === "LAND_PLOT" && type && type.code === "PLOT"))
      return "Plot use is available for land parcels.";
    const landIds = sql`ARRAY[${sql.join(
      input.landUseIds.map((id) => sql`${id}::uuid`),
      sql`, `,
    )}]::uuid[]`;
    if (input.landUseIds.length) {
      const matches = await tx.execute(sql`
        SELECT id FROM land_use_types WHERE id = ANY(${landIds}) AND is_active FOR SHARE
      `);
      if (matches.rows.length !== input.landUseIds.length) return "Choose an available plot use.";
    }
    const configuration = input.configuration;
    if (input.purpose && !allowedPurposes(code).some(({ value }) => value === input.purpose))
      return "Choose a listing purpose supported by this category.";
    const unit = input.area
      ? allowedUnits(code).find(({ value }) => value === input.areaUnit)
      : null;
    if (input.area && !unit) return "Choose an area unit supported by this category.";
    const area =
      input.area && unit
        ? sql`round(${input.area}::numeric * ${unit.factor}::numeric, 6)`
        : sql`NULL`;
    let itemId = input.id || randomUUID();
    if (input.id) {
      const existing = (
        await tx.execute<{
          publication_status: string;
          moderation_status: string;
          revision_of_id: string | null;
        }>(sql`
          SELECT publication_status, moderation_status, revision_of_id
          FROM portfolio_items WHERE id = ${input.id}::uuid AND entity_id = ${input.entityId}::uuid FOR UPDATE
        `)
      ).rows[0];
      if (!existing) return "This project is no longer available to edit.";
      if (
        existing.publication_status === "PUBLISHED" &&
        existing.moderation_status === "APPROVED" &&
        !existing.revision_of_id
      ) {
        const open = await tx.execute(
          sql`SELECT 1 FROM portfolio_items WHERE revision_of_id = ${input.id}::uuid AND publication_status = 'DRAFT'`,
        );
        if (open.rows.length)
          return "There are already draft changes for this project. Reopen the editor.";
        itemId = randomUUID();
        // The original stays public; only editable fields are initialized here.
        // Existing project facts and original media remain on the canonical item.
        await tx.execute(sql`
          INSERT INTO portfolio_items (id, entity_id, item_kind_id, title, public_slug,
            revision_of_id, primary_category_id, area_type, listing_purpose, price_amount_paise, price_context)
          SELECT ${itemId}::uuid, entity_id, item_kind_id, title, ${"revision-" + itemId},
            id, primary_category_id, area_type, listing_purpose, price_amount_paise, price_context
          FROM portfolio_items WHERE id = ${input.id}::uuid
        `);
      }
    } else {
      await tx.execute(sql`
        INSERT INTO portfolio_items (id, entity_id, item_kind_id, title, public_slug)
        VALUES (${itemId}::uuid, ${input.entityId}::uuid,
          (SELECT id FROM portfolio_item_kinds WHERE code = 'PROJECT'), ${input.title},
          ${(slug || "project") + "-" + itemId})
      `);
    }
    const saved = await tx.execute(sql`
      UPDATE portfolio_items SET title = ${input.title}, description = ${input.description || null},
        locality = ${input.locality || null}, price_amount_paise = ${input.price},
        price_context = CASE WHEN ${input.price}::bigint IS NULL THEN NULL
          WHEN listing_purpose IS NOT DISTINCT FROM ${input.purpose}::text AND price_context IS NOT NULL THEN price_context
          WHEN ${input.purpose}::text = 'RENT' THEN 'MONTH'
          WHEN ${input.purpose}::text = 'LEASE' THEN 'LEASE' ELSE 'TOTAL' END,
        primary_category_id = ${input.categoryId}::uuid, property_type_id = ${input.typeId}::uuid,
        classification_source = CASE WHEN ${input.categoryId}::uuid IS NULL THEN NULL ELSE 'USER_SELECTED' END,
        classification_status = CASE WHEN ${input.categoryId}::uuid IS NULL THEN 'UNCLASSIFIED' ELSE 'CONFIRMED' END,
        classification_confirmed_at = CASE WHEN ${input.categoryId}::uuid IS NOT NULL THEN now() END,
        residential_configuration_kind = ${configuration ? (configuration.endsWith("RK") ? "RK" : "BHK") : null},
        residential_room_count = ${configuration ? Number(configuration[0]) : null},
        residential_room_count_plus = ${configuration.endsWith("+")},
        listing_purpose = ${input.purpose}, original_area_value = ${input.area}::numeric,
        original_area_unit = ${unit?.value ?? null}, canonical_area_sqm = ${area},
        area_type = CASE WHEN ${input.area}::numeric IS NULL THEN NULL
          WHEN ${code ?? ""} = 'LAND_PLOT' THEN 'PLOT'
          WHEN primary_category_id = ${input.categoryId}::uuid THEN area_type END,
        last_updated_at = now()
      WHERE id = ${itemId}::uuid AND entity_id = ${input.entityId}::uuid
        AND publication_status = 'DRAFT' AND moderation_status = 'PENDING' AND submitted_for_review_at IS NULL
      RETURNING id
    `);
    if (!saved.rows.length) return "This draft is no longer available to edit.";

    if (gallery) {
      const current = (
        await tx.execute<{ photos: string[]; parent: string | null }>(sql`
        SELECT ${editablePhotoIds} AS photos, revision_of_id AS parent
        FROM portfolio_items pi WHERE id = ${itemId}::uuid
      `)
      ).rows[0];
      if (
        current.photos.length !== gallery.previous.length ||
        current.photos.some((id, index) => id !== gallery.previous[index])
      )
        throw new ProjectPhotoConflict(
          "Photos changed in another session. Reopen the editor to see the latest photos.",
        );

      const retained = await tx.execute<{
        id: string;
        storage_object_key: string;
        width_px: number;
        height_px: number;
        mime_type: string;
        alt_text: string | null;
        moderation_status: string;
        created_at: string;
      }>(sql`
        DELETE FROM portfolio_item_media WHERE portfolio_item_id = ${itemId}::uuid
        RETURNING id, storage_object_key, width_px, height_px, mime_type, alt_text, moderation_status, created_at::text
      `);
      const rows = new Map(retained.rows.map((photo) => [photo.id, photo]));
      for (const photo of gallery.prepared)
        rows.set(photo.id, {
          id: photo.id,
          storage_object_key: photo.key,
          width_px: photo.width,
          height_px: photo.height,
          mime_type: "image/webp",
          alt_text: null,
          moderation_status: "PENDING",
          created_at: new Date().toISOString(),
        });

      let slot = 0;
      for (const id of gallery.order) {
        const photo = rows.get(id);
        if (!photo && current.parent && current.photos.includes(id)) continue;
        if (!photo)
          throw new ProjectPhotoConflict("A photo is no longer available. Reopen the editor.");
        ++slot;
        await tx.execute(sql`
          INSERT INTO portfolio_item_media (id, portfolio_item_id, storage_object_key, display_order,
            media_role, alt_text, width_px, height_px, mime_type, moderation_status, created_at)
          VALUES (${id}::uuid, ${itemId}::uuid, ${photo.storage_object_key}, ${slot},
            ${slot === 1 ? "COVER" : "GALLERY"}, ${photo.alt_text}, ${photo.width_px},
            ${photo.height_px}, ${photo.mime_type}, ${photo.moderation_status}, ${photo.created_at}::timestamptz)
        `);
      }
      if (current.parent)
        await tx.execute(sql`UPDATE portfolio_items SET revision_photo_plan = ${uuidList(gallery.order)}
          WHERE id = ${itemId}::uuid`);
    }

    await tx.execute(sql`
      DELETE FROM portfolio_item_cities WHERE portfolio_item_id = ${itemId}::uuid
        AND is_primary AND city_id IS DISTINCT FROM ${input.cityId}::uuid
    `);
    if (input.cityId)
      await tx.execute(sql`
      INSERT INTO portfolio_item_cities (portfolio_item_id, city_id, is_primary)
      VALUES (${itemId}::uuid, ${input.cityId}::uuid, true)
      ON CONFLICT (portfolio_item_id, city_id) DO UPDATE SET is_primary = true
    `);
    await tx.execute(sql`
      DELETE FROM portfolio_item_land_uses WHERE portfolio_item_id = ${itemId}::uuid
        AND NOT (land_use_type_id = ANY(${landIds}))
    `);
    if (input.landUseIds.length)
      await tx.execute(sql`
      INSERT INTO portfolio_item_land_uses (portfolio_item_id, land_use_type_id)
      SELECT ${itemId}::uuid, unnest(${landIds}) ON CONFLICT DO NOTHING
    `);
    return null;
  });
}

/**
 * Featuring is a profile presentation preference, not a moderation or Rank
 * change. Serializing on the entity and clearing before writing avoids
 * conflicts with the existing immediate unique featured-order index.
 */
export async function setPortfolioFeature(
  ownerId: string,
  entityId: string,
  itemId: string,
  position: number | null,
) {
  if (position !== null && ![1, 2, 3].includes(position))
    return "Choose a valid featured position.";
  return getDatabase().transaction(async (tx) => {
    const entity = await tx.execute(sql`
      SELECT id FROM entities WHERE id = ${entityId}::uuid AND owner_account_id = ${ownerId}::uuid
        AND publication_status = 'PUBLISHED' AND moderation_status = 'APPROVED' FOR UPDATE
    `);
    if (!entity.rows.length) return "This profile is no longer available to edit.";
    const items = (
      await tx.execute<{ id: string; featured_order: number | null }>(sql`
      SELECT id, featured_order FROM portfolio_items WHERE entity_id = ${entityId}::uuid
        AND publication_status = 'PUBLISHED' AND moderation_status = 'APPROVED'
        AND revision_of_id IS NULL AND (featured_order IS NOT NULL OR id = ${itemId}::uuid)
      ORDER BY featured_order NULLS LAST, id FOR UPDATE
    `)
    ).rows;
    if (!items.some((item) => item.id === itemId))
      return "Only a published project can be featured.";
    const ordered = items.filter((item) => item.id !== itemId).map((item) => item.id);
    if (position !== null) {
      if (ordered.length >= 3) return "Remove a featured project before adding another.";
      ordered.splice(Math.min(position - 1, ordered.length), 0, itemId);
    }
    // Also release any slots held by unpublished/restricted items.
    await tx.execute(sql`UPDATE portfolio_items SET featured_order = NULL
      WHERE entity_id = ${entityId}::uuid AND featured_order IS NOT NULL`);
    for (const [index, id] of ordered.entries()) {
      await tx.execute(sql`UPDATE portfolio_items SET featured_order = ${index + 1}
        WHERE id = ${id}::uuid AND entity_id = ${entityId}::uuid`);
    }
    return null;
  });
}

export async function submitPortfolioDraft(ownerId: string, itemId: string) {
  return getDatabase().transaction(async (tx) => {
    const item = (
      await tx.execute<{ entity_id: string; submitted: boolean }>(sql`
      SELECT pi.entity_id, pi.submitted_for_review_at IS NOT NULL AS submitted
      FROM portfolio_items pi JOIN entities e ON e.id = pi.entity_id
      WHERE pi.id = ${itemId}::uuid AND e.owner_account_id = ${ownerId}::uuid
        AND pi.publication_status = 'DRAFT' AND pi.moderation_status = 'PENDING'
        AND (pi.revision_of_id IS NULL OR EXISTS (SELECT 1 FROM portfolio_items original
          WHERE original.id = pi.revision_of_id AND original.publication_status = 'PUBLISHED'
            AND original.moderation_status = 'APPROVED'))
      FOR UPDATE OF pi
    `)
    ).rows[0];
    if (!item) return "This draft is no longer available to submit.";
    if (item.submitted) return null;
    const city = await tx.execute(sql`
      SELECT 1 FROM portfolio_item_cities pc
      JOIN city_listings l ON l.city_id = pc.city_id AND l.entity_id = ${item.entity_id}::uuid
      WHERE pc.portfolio_item_id = ${itemId}::uuid AND pc.is_primary
        AND l.publication_status = 'PUBLISHED' AND l.unassigned_at IS NULL
      FOR SHARE OF l
    `);
    if (!city.rows.length) return "Choose an active city in Edit draft before submitting.";
    await tx.execute(
      sql`UPDATE portfolio_items SET submitted_for_review_at = now() WHERE id = ${itemId}::uuid`,
    );
    return null;
  });
}

export async function publicProjectDetails(itemId: string) {
  const db = getDatabase();
  const gate = sql`p.id = ${itemId}::uuid AND p.publication_status = 'PUBLISHED' AND p.moderation_status = 'APPROVED'
    AND e.publication_status = 'PUBLISHED' AND e.moderation_status = 'APPROVED'`;
  const [details, configurations, amenities, registrations] = await Promise.all([
    db.execute<{
      developer: string | null;
      status: string | null;
      possession: string | null;
      configuration: string | null;
      address: string | null;
      brochure: string | null;
      confirmed: string | null;
    }>(sql`
      SELECT coalesce(d.developer_display_name, de.public_name) AS developer, s.public_name AS status,
        d.possession_date::text AS possession, d.configuration_summary AS configuration,
        d.public_address AS address, d.brochure_external_url AS brochure, d.facts_confirmed_at::text AS confirmed
      FROM portfolio_project_details d JOIN portfolio_items p ON p.id = d.portfolio_item_id
      JOIN entities e ON e.id = p.entity_id LEFT JOIN project_statuses s ON s.id = d.project_status_id
      LEFT JOIN entities de ON de.id = d.developer_entity_id AND de.publication_status = 'PUBLISHED' AND de.moderation_status = 'APPROVED'
      WHERE ${gate}`),
    db.execute<{
      label: string;
      minimum: string | null;
      maximum: string | null;
      minPrice: string | null;
      maxPrice: string | null;
      unit: string | null;
    }>(sql`
      SELECT c.public_label AS label,c.minimum_area_sqm AS minimum,c.maximum_area_sqm AS maximum,
        c.minimum_price_paise AS "minPrice", c.maximum_price_paise AS "maxPrice", c.preferred_area_unit AS unit
      FROM portfolio_project_configurations c JOIN portfolio_items p ON p.id = c.portfolio_item_id JOIN entities e ON e.id=p.entity_id
      WHERE ${gate} ORDER BY c.display_order`),
    db.execute<{ name: string }>(sql`
      SELECT a.public_name AS name FROM portfolio_project_amenities pa JOIN amenities a ON a.id=pa.amenity_id
      JOIN portfolio_items p ON p.id=pa.portfolio_item_id JOIN entities e ON e.id=p.entity_id
      WHERE ${gate} AND a.is_active ORDER BY a.display_order`),
    db.execute<{ authority: string; number: string; phase: string | null; url: string | null }>(sql`
      SELECT r.authority_code AS authority,r.registration_number AS number,r.phase_label AS phase,r.public_source_url AS url
      FROM portfolio_project_registrations r JOIN portfolio_items p ON p.id=r.portfolio_item_id JOIN entities e ON e.id=p.entity_id
      WHERE ${gate} ORDER BY r.authority_code,r.registration_number`),
  ]);
  return {
    details: details.rows[0],
    configurations: configurations.rows,
    amenities: amenities.rows,
    registrations: registrations.rows,
  };
}
