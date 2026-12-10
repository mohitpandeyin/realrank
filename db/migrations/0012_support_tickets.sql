BEGIN;

CREATE TABLE support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_account_id uuid REFERENCES owner_accounts(id) ON DELETE SET NULL,
  pending_checkout_id uuid REFERENCES pending_checkouts(id) ON DELETE SET NULL,
  source text NOT NULL CHECK (source IN ('public', 'owner', 'payment', 'account')),
  issue_type text NOT NULL CHECK (
    issue_type IN ('payment', 'listing', 'rank', 'account', 'city', 'content', 'technical', 'other')
  ),
  description text NOT NULL CHECK (char_length(btrim(description)) BETWEEN 1 AND 1000),
  reply_phone text NOT NULL CHECK (reply_phone ~ '^\+91[6-9][0-9]{9}$'),
  reported_order_reference text CHECK (char_length(reported_order_reference) <= 64),
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((pending_checkout_id IS NULL AND reported_order_reference IS NULL) OR issue_type = 'payment')
);

CREATE INDEX support_tickets_phone_recent_idx ON support_tickets (reply_phone, created_at DESC);
CREATE INDEX support_tickets_queue_idx ON support_tickets (status, created_at);

ALTER TABLE support_tickets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE support_tickets FROM PUBLIC;
DO $$
DECLARE
  api_role name;
BEGIN
  FOR api_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role') LOOP
    EXECUTE format('REVOKE ALL ON TABLE public.support_tickets FROM %I', api_role);
  END LOOP;
END;
$$;

COMMIT;
