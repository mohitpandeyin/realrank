BEGIN;

ALTER TABLE pending_checkouts ADD COLUMN city_opening_requested boolean NOT NULL DEFAULT false;
ALTER TABLE pending_checkouts ADD CONSTRAINT pending_checkout_city_opening_is_for_new_entity
  CHECK (NOT city_opening_requested OR (intent = 'NEW_ENTITY' AND requested_city_id IS NOT NULL));

CREATE FUNCTION rr_activate_city_for_captured_listing() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM payments p
    JOIN payment_line_items pli ON pli.payment_id = p.id AND pli.entity_id = p.entity_id
    JOIN ranking_contributions rc ON rc.payment_line_item_id = pli.id AND rc.entity_id = p.entity_id
    JOIN city_listings l ON l.entity_id = p.entity_id AND l.city_id = NEW.requested_city_id
    JOIN entities e ON e.id = p.entity_id
    WHERE p.pending_checkout_id = NEW.id AND p.entity_id = NEW.entity_id
      AND p.status = 'CAPTURED' AND p.gateway_payment_id IS NOT NULL
      AND pli.purpose = 'RANK_CONTRIBUTION' AND pli.requested_city_id = NEW.requested_city_id
      AND rc.source = 'PAYMENT' AND rc.amount_paise = pli.amount_paise
      AND l.publication_status = 'PUBLISHED' AND l.unassigned_at IS NULL
      AND e.publication_status = 'PUBLISHED' AND e.moderation_status = 'APPROVED'
  ) THEN
    UPDATE cities SET realrank_status = 'LIVE', first_live_at = COALESCE(first_live_at, now())
    WHERE id = NEW.requested_city_id AND source_active AND catalog_status = 'AVAILABLE'
      AND realrank_status IN ('UNOPENED', 'EMPTY');
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER pending_checkout_paid_city_activation
AFTER UPDATE OF status ON pending_checkouts
FOR EACH ROW WHEN (NEW.city_opening_requested AND NEW.status = 'CAPTURED' AND OLD.status <> 'CAPTURED')
EXECUTE FUNCTION rr_activate_city_for_captured_listing();

REVOKE EXECUTE ON FUNCTION rr_activate_city_for_captured_listing() FROM PUBLIC;

DO $$
DECLARE
  api_role name;
BEGIN
  FOR api_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role') LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.rr_activate_city_for_captured_listing() FROM %I', api_role);
  END LOOP;
END;
$$;

COMMIT;
