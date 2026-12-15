BEGIN;

-- A revision is an ordinary private draft with a stable link to its live item.
-- It can never become a second public project, even under the pre-0019 code.
ALTER TABLE portfolio_items
  ADD COLUMN revision_of_id uuid,
  ADD CONSTRAINT portfolio_items_entity_id_id_unique UNIQUE (entity_id, id),
  ADD CONSTRAINT portfolio_revision_parent FOREIGN KEY (entity_id, revision_of_id)
    REFERENCES portfolio_items(entity_id, id) ON DELETE CASCADE,
  ADD CONSTRAINT portfolio_revision_private CHECK (revision_of_id IS NULL OR
    (revision_of_id <> id AND publication_status IN ('DRAFT', 'ARCHIVED')
       AND featured_order IS NULL));

CREATE UNIQUE INDEX portfolio_one_open_revision
  ON portfolio_items (revision_of_id)
  WHERE revision_of_id IS NOT NULL AND publication_status = 'DRAFT';

-- Existing approved media and public item/slug/analytics identity stay in place.
-- Only selected new media are promoted; no storage object is copied or deleted.
CREATE FUNCTION rr_approve_portfolio_revision(item_id uuid, review_reason text, approved_photos uuid[])
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE
  draft portfolio_items%ROWTYPE;
  target portfolio_items%ROWTYPE;
  listing_id uuid;
  next_photo uuid;
  next_order smallint;
BEGIN
  IF review_reason IS NULL OR char_length(btrim(review_reason)) NOT BETWEEN 1 AND 500
     OR approved_photos IS NULL THEN
    RAISE EXCEPTION 'A valid reason and photo selection are required';
  END IF;

  PERFORM 1 FROM entities e JOIN portfolio_items p ON p.entity_id = e.id
    WHERE p.id = item_id AND e.publication_status = 'PUBLISHED'
      AND e.moderation_status = 'APPROVED' FOR SHARE OF e;
  IF NOT FOUND THEN RAISE EXCEPTION 'Entity is not eligible to publish'; END IF;

  SELECT * INTO draft FROM portfolio_items WHERE id = item_id
    AND revision_of_id IS NOT NULL AND publication_status = 'DRAFT'
    AND moderation_status = 'PENDING' AND submitted_for_review_at IS NOT NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Revision is not awaiting review'; END IF;

  SELECT * INTO target FROM portfolio_items WHERE id = draft.revision_of_id
    AND entity_id = draft.entity_id AND revision_of_id IS NULL
    AND publication_status = 'PUBLISHED' AND moderation_status = 'APPROVED' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Original item is not eligible to update'; END IF;

  SELECT l.id INTO listing_id FROM portfolio_item_cities pc
    JOIN city_listings l ON l.city_id = pc.city_id AND l.entity_id = draft.entity_id
    WHERE pc.portfolio_item_id = item_id AND pc.is_primary AND l.publication_status = 'PUBLISHED'
      AND l.unassigned_at IS NULL FOR SHARE OF l;
  IF listing_id IS NULL THEN RAISE EXCEPTION 'A primary active city is required'; END IF;

  IF EXISTS (
    SELECT 1 FROM unnest(approved_photos) AS selected(id)
    WHERE NOT EXISTS (SELECT 1 FROM portfolio_item_media m WHERE m.id = selected.id
      AND m.portfolio_item_id = item_id AND m.moderation_status IN ('PENDING', 'APPROVED'))
  ) THEN RAISE EXCEPTION 'Photo selection does not match this revision'; END IF;

  -- Replace only the fields supported by the existing owner editor.
  UPDATE portfolio_items SET title = draft.title, description = draft.description,
    locality = draft.locality, price_amount_paise = draft.price_amount_paise,
    price_context = draft.price_context, primary_category_id = draft.primary_category_id,
    property_type_id = draft.property_type_id, classification_source = draft.classification_source,
    classification_status = draft.classification_status,
    classification_confirmed_at = draft.classification_confirmed_at,
    residential_configuration_kind = draft.residential_configuration_kind,
    residential_room_count = draft.residential_room_count,
    residential_room_count_plus = draft.residential_room_count_plus,
    listing_purpose = draft.listing_purpose, original_area_value = draft.original_area_value,
    original_area_unit = draft.original_area_unit, canonical_area_sqm = draft.canonical_area_sqm,
    area_type = draft.area_type, last_updated_at = now()
  WHERE id = target.id;

  DELETE FROM portfolio_item_cities p WHERE p.portfolio_item_id = target.id AND p.is_primary
    AND NOT EXISTS (SELECT 1 FROM portfolio_item_cities d WHERE d.portfolio_item_id = item_id
      AND d.is_primary AND d.city_id = p.city_id);
  INSERT INTO portfolio_item_cities(portfolio_item_id, city_id, is_primary)
    SELECT target.id, city_id, true FROM portfolio_item_cities
      WHERE portfolio_item_id = item_id AND is_primary
    ON CONFLICT (portfolio_item_id, city_id) DO UPDATE SET is_primary = true;

  DELETE FROM portfolio_item_land_uses WHERE portfolio_item_id = target.id;
  INSERT INTO portfolio_item_land_uses(portfolio_item_id, land_use_type_id)
    SELECT target.id, land_use_type_id FROM portfolio_item_land_uses WHERE portfolio_item_id = item_id;

  UPDATE portfolio_item_media SET moderation_status = 'REJECTED'
    WHERE portfolio_item_id = item_id AND moderation_status IN ('PENDING', 'APPROVED')
      AND NOT (id = ANY(approved_photos));

  FOR next_photo IN SELECT id FROM portfolio_item_media WHERE portfolio_item_id = item_id
    AND id = ANY(approved_photos) ORDER BY display_order, id
  LOOP
    SELECT n INTO next_order FROM generate_series(1,10) AS n
      WHERE NOT EXISTS (SELECT 1 FROM portfolio_item_media m
        WHERE m.portfolio_item_id = target.id AND m.display_order = n) ORDER BY n LIMIT 1;
    IF next_order IS NULL THEN RAISE EXCEPTION 'Project photo limit reached'; END IF;
    UPDATE portfolio_item_media SET portfolio_item_id = target.id, display_order = next_order,
      media_role = CASE WHEN EXISTS (SELECT 1 FROM portfolio_item_media m
        WHERE m.portfolio_item_id = target.id AND m.media_role = 'COVER')
        THEN 'GALLERY' ELSE 'COVER' END,
      moderation_status = 'APPROVED'
    WHERE id = next_photo;
  END LOOP;

  UPDATE portfolio_items SET publication_status = 'ARCHIVED', moderation_status = 'APPROVED',
    submitted_for_review_at = NULL, last_updated_at = now() WHERE id = item_id;
  INSERT INTO portfolio_review_decisions (portfolio_item_id, decision, reason)
    VALUES (item_id, 'APPROVE', btrim(review_reason));
END;
$$;

REVOKE ALL ON FUNCTION rr_approve_portfolio_revision(uuid, text, uuid[]) FROM PUBLIC;
DO $$
DECLARE api_role name;
BEGIN
  FOR api_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role') LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.rr_approve_portfolio_revision(uuid, text, uuid[]) FROM %I', api_role);
  END LOOP;
END;
$$;

COMMIT;
