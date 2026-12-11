BEGIN;
CREATE TABLE payment_review_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id uuid NOT NULL REFERENCES payments(id),
  staff_id uuid NOT NULL REFERENCES staff_accounts(id),
  action text NOT NULL CHECK (action IN ('RECONCILED', 'ESCALATED', 'REFUND_REQUESTED')),
  payment_status text NOT NULL,
  payment_updated_at timestamptz NOT NULL,
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX payment_review_activity_payment_idx ON payment_review_activity(payment_id, created_at DESC);
CREATE TRIGGER payment_review_activity_append_only
BEFORE UPDATE OR DELETE OR TRUNCATE ON payment_review_activity
FOR EACH STATEMENT EXECUTE FUNCTION rr_support_activity_is_append_only();
ALTER TABLE payment_review_activity ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON payment_review_activity FROM PUBLIC;
DO $$
DECLARE api_role name;
BEGIN
  FOR api_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role') LOOP
    EXECUTE format('REVOKE ALL ON public.payment_review_activity FROM %I', api_role);
  END LOOP;
END;
$$;
COMMIT;
