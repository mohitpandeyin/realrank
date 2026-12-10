BEGIN;

ALTER TABLE portfolio_items ADD COLUMN submitted_for_review_at timestamptz;
CREATE INDEX portfolio_review_queue_idx ON portfolio_items (submitted_for_review_at)
WHERE publication_status = 'DRAFT' AND moderation_status = 'PENDING' AND submitted_for_review_at IS NOT NULL;

CREATE TABLE portfolio_review_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  portfolio_item_id uuid NOT NULL REFERENCES portfolio_items(id) ON DELETE RESTRICT,
  actor_role name NOT NULL DEFAULT current_user,
  decision text NOT NULL CHECK (decision IN ('APPROVE', 'RETURN')),
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE portfolio_review_decisions ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION rr_review_portfolio_item(item_id uuid, review_decision text, review_reason text, approved_photos uuid[])
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE
  listing_id uuid;
  item_entity uuid;
BEGIN
  IF review_decision IS NULL OR review_decision NOT IN ('APPROVE', 'RETURN')
     OR review_reason IS NULL OR char_length(btrim(review_reason)) NOT BETWEEN 1 AND 500
     OR approved_photos IS NULL THEN
    RAISE EXCEPTION 'A valid decision, reason and photo selection are required';
  END IF;

  SELECT e.id INTO item_entity FROM entities e JOIN portfolio_items pi ON pi.entity_id = e.id
    WHERE pi.id = item_id FOR SHARE OF e;

  PERFORM 1 FROM portfolio_items pi
  WHERE pi.id = item_id AND pi.publication_status = 'DRAFT' AND pi.moderation_status = 'PENDING'
    AND pi.submitted_for_review_at IS NOT NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Item is not awaiting review'; END IF;

  IF review_decision = 'APPROVE' THEN
    PERFORM 1 FROM entities WHERE id = item_entity AND publication_status = 'PUBLISHED'
      AND moderation_status = 'APPROVED' FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Entity is not eligible to publish'; END IF;
    SELECT l.id INTO listing_id FROM portfolio_item_cities pc
      JOIN city_listings l ON l.city_id = pc.city_id AND l.entity_id = item_entity
      WHERE pc.portfolio_item_id = item_id AND pc.is_primary AND l.publication_status = 'PUBLISHED'
        AND l.unassigned_at IS NULL FOR SHARE OF l;
    IF listing_id IS NULL THEN RAISE EXCEPTION 'A primary active city is required'; END IF;

    IF EXISTS (SELECT 1 FROM unnest(approved_photos) AS selected(id)
       WHERE NOT EXISTS (
         SELECT 1 FROM portfolio_item_media m WHERE m.id = selected.id AND m.portfolio_item_id = item_id
           AND m.moderation_status IN ('PENDING', 'APPROVED')
       )) THEN RAISE EXCEPTION 'Photo selection does not match this item'; END IF;

    UPDATE portfolio_item_media SET moderation_status = CASE WHEN id = ANY(approved_photos) THEN 'APPROVED' ELSE 'REJECTED' END
      WHERE portfolio_item_id = item_id AND moderation_status IN ('PENDING', 'APPROVED');

    UPDATE portfolio_items SET publication_status = 'PUBLISHED', moderation_status = 'APPROVED',
      published_at = now(), last_updated_at = now(), submitted_for_review_at = NULL WHERE id = item_id;
  ELSE
    UPDATE portfolio_items SET submitted_for_review_at = NULL WHERE id = item_id;
  END IF;

  INSERT INTO portfolio_review_decisions (portfolio_item_id, decision, reason)
  VALUES (item_id, review_decision, btrim(review_reason));
END;
$$;

REVOKE EXECUTE ON FUNCTION rr_review_portfolio_item(uuid, text, text, uuid[]) FROM PUBLIC;

-- Supabase can grant new objects directly to its API roles in addition to PUBLIC.
DO $$
DECLARE
  api_role name;
BEGIN
  FOR api_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role') LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.rr_review_portfolio_item(uuid, text, text, uuid[]) FROM %I', api_role);
    EXECUTE format('REVOKE ALL ON TABLE public.portfolio_review_decisions FROM %I', api_role);
  END LOOP;
END;
$$;

COMMIT;
