BEGIN;

-- Null preserves the append-only contract for revisions saved before this release.
ALTER TABLE portfolio_items ADD COLUMN revision_photo_plan uuid[],
  ADD CONSTRAINT portfolio_revision_photo_plan CHECK (
    revision_photo_plan IS NULL OR (revision_of_id IS NOT NULL AND cardinality(revision_photo_plan) <= 10)
  );

ALTER FUNCTION rr_approve_portfolio_revision(uuid, text, uuid[])
  RENAME TO rr_approve_portfolio_revision_legacy;

CREATE FUNCTION rr_approve_portfolio_revision(item_id uuid, review_reason text, approved_photos uuid[])
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE
  draft portfolio_items%ROWTYPE;
  chosen portfolio_item_media[];
BEGIN
  PERFORM 1 FROM entities e JOIN portfolio_items p ON p.entity_id = e.id
    WHERE p.id = item_id AND e.publication_status = 'PUBLISHED'
      AND e.moderation_status = 'APPROVED' FOR SHARE OF e;
  IF NOT FOUND THEN RAISE EXCEPTION 'Entity is not eligible to publish'; END IF;
  SELECT * INTO draft FROM portfolio_items WHERE id = item_id
    AND revision_of_id IS NOT NULL AND publication_status = 'DRAFT'
    AND moderation_status = 'PENDING' AND submitted_for_review_at IS NOT NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Revision is not awaiting review'; END IF;
  IF draft.revision_photo_plan IS NULL THEN
    PERFORM rr_approve_portfolio_revision_legacy(item_id, review_reason, approved_photos);
    RETURN;
  END IF;

  PERFORM 1 FROM portfolio_items WHERE id = draft.revision_of_id AND entity_id = draft.entity_id
    AND publication_status = 'PUBLISHED' AND moderation_status = 'APPROVED' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Original item is not eligible to update'; END IF;

  IF approved_photos IS NULL OR EXISTS (
    SELECT 1 FROM unnest(approved_photos) AS selected(id)
    WHERE NOT EXISTS (
      SELECT 1 FROM portfolio_item_media m WHERE m.id = selected.id AND m.portfolio_item_id = item_id
        AND m.moderation_status IN ('PENDING', 'APPROVED')
        AND m.id = ANY(draft.revision_photo_plan)
    )
  ) THEN RAISE EXCEPTION 'Photo selection does not match this revision'; END IF;

  SELECT coalesce(array_agg(m ORDER BY proposed.position), ARRAY[]::portfolio_item_media[]) INTO chosen
    FROM unnest(draft.revision_photo_plan) WITH ORDINALITY AS proposed(id, position)
    JOIN portfolio_item_media m ON m.id = proposed.id
    WHERE (m.portfolio_item_id = draft.revision_of_id AND m.moderation_status = 'APPROVED')
       OR (m.portfolio_item_id = item_id AND m.id = ANY(approved_photos));

  -- Reinsert in order to avoid transient conflicts with the existing non-deferrable
  -- position and single-cover indexes. Retained photos keep their ids and keys.
  DELETE FROM portfolio_item_media WHERE portfolio_item_id = draft.revision_of_id
    OR (portfolio_item_id = item_id AND id = ANY(approved_photos));
  INSERT INTO portfolio_item_media (id, portfolio_item_id, storage_object_key, display_order,
    media_role, alt_text, width_px, height_px, mime_type, moderation_status, created_at)
  SELECT m.id, draft.revision_of_id, m.storage_object_key, position,
    CASE WHEN position = 1 THEN 'COVER' ELSE 'GALLERY' END, m.alt_text,
    m.width_px, m.height_px, m.mime_type, 'APPROVED', m.created_at
  FROM unnest(chosen) WITH ORDINALITY AS m(id, portfolio_item_id, storage_object_key,
    display_order, media_role, alt_text, width_px, height_px, mime_type, moderation_status, created_at, position);

  -- Apply the normal listing changes and audit event in the same transaction.
  PERFORM rr_approve_portfolio_revision_legacy(item_id, review_reason, ARRAY[]::uuid[]);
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
