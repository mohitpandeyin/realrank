BEGIN;
CREATE TABLE city_review_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id uuid NOT NULL REFERENCES cities(id),
  staff_id uuid NOT NULL REFERENCES staff_accounts(id),
  previous_status text NOT NULL CHECK (previous_status IN ('AVAILABLE', 'REVIEW', 'BLOCKED', 'RETIRED')),
  catalog_status text NOT NULL CHECK (catalog_status IN ('AVAILABLE', 'REVIEW', 'BLOCKED', 'RETIRED')),
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX city_review_activity_city_idx ON city_review_activity(city_id, created_at DESC);
CREATE TRIGGER city_review_activity_append_only
BEFORE UPDATE OR DELETE OR TRUNCATE ON city_review_activity
FOR EACH STATEMENT EXECUTE FUNCTION rr_support_activity_is_append_only();
ALTER TABLE city_review_activity ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON city_review_activity FROM PUBLIC;
DO $$
DECLARE api_role name;
BEGIN
  FOR api_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role') LOOP
    EXECUTE format('REVOKE ALL ON public.city_review_activity FROM %I', api_role);
  END LOOP;
END;
$$;
COMMIT;
