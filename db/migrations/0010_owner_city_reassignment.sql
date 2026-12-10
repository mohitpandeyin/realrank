BEGIN;

CREATE TABLE city_reassignment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_account_id uuid NOT NULL REFERENCES owner_accounts(id) ON DELETE RESTRICT,
  previous_listing_id uuid NOT NULL UNIQUE REFERENCES city_listings(id) ON DELETE RESTRICT,
  replacement_listing_id uuid NOT NULL UNIQUE REFERENCES city_listings(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (previous_listing_id <> replacement_listing_id)
);

ALTER TABLE city_reassignment_events ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION rr_preserve_city_reassignment() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'City reassignment history is append-only';
END;
$$;

CREATE TRIGGER city_reassignment_events_append_only
BEFORE UPDATE OR DELETE ON city_reassignment_events
FOR EACH ROW EXECUTE FUNCTION rr_preserve_city_reassignment();

REVOKE ALL ON TABLE city_reassignment_events FROM PUBLIC;

DO $$
DECLARE
  api_role name;
BEGIN
  FOR api_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role') LOOP
    EXECUTE format('REVOKE ALL ON TABLE public.city_reassignment_events FROM %I', api_role);
  END LOOP;
END;
$$;

COMMIT;
