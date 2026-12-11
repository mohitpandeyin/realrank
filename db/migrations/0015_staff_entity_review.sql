BEGIN;

CREATE TABLE entity_review_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_id uuid NOT NULL REFERENCES entities(id),
  staff_id uuid NOT NULL REFERENCES staff_accounts(id),
  action text NOT NULL CHECK (action IN ('NOTE', 'REQUEST_CHANGES', 'SUSPEND', 'RESTORE')),
  previous_status text NOT NULL,
  moderation_status text NOT NULL,
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (previous_status IN ('PENDING', 'APPROVED', 'RESTRICTED', 'REJECTED')),
  CHECK (moderation_status IN ('PENDING', 'APPROVED', 'RESTRICTED', 'REJECTED')),
  CHECK ((action IN ('NOTE', 'REQUEST_CHANGES') AND previous_status = moderation_status)
      OR (action = 'SUSPEND' AND previous_status = 'APPROVED' AND moderation_status = 'RESTRICTED')
      OR (action = 'RESTORE' AND previous_status = 'RESTRICTED' AND moderation_status = 'APPROVED'))
);
CREATE INDEX entity_review_activity_entity_idx ON entity_review_activity(entity_id, created_at);
CREATE TRIGGER entity_review_activity_append_only
BEFORE UPDATE OR DELETE OR TRUNCATE ON entity_review_activity
FOR EACH STATEMENT EXECUTE FUNCTION rr_support_activity_is_append_only();
ALTER TABLE entity_review_activity ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON entity_review_activity FROM PUBLIC;
DO $$
DECLARE api_role name;
BEGIN
  FOR api_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role') LOOP
    EXECUTE format('REVOKE ALL ON public.entity_review_activity FROM %I', api_role);
  END LOOP;
END;
$$;
COMMIT;
