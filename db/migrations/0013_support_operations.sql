BEGIN;

CREATE TABLE staff_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id uuid NOT NULL UNIQUE,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'reviewer' CHECK (role IN ('reviewer', 'finance', 'administrator')),
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACTIVE', 'DISABLED')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE staff_access_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid NOT NULL REFERENCES staff_accounts(id),
  decided_by uuid NOT NULL REFERENCES staff_accounts(id),
  role text NOT NULL CHECK (role IN ('reviewer', 'finance', 'administrator')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (staff_id <> decided_by)
);

CREATE TABLE support_attachments (
  ticket_id uuid PRIMARY KEY REFERENCES support_tickets(id) ON DELETE CASCADE,
  object_key text NOT NULL UNIQUE CHECK (object_key LIKE 'support/%'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE support_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES support_tickets(id),
  staff_id uuid NOT NULL REFERENCES staff_accounts(id),
  previous_status text NOT NULL CHECK (previous_status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED')),
  status text NOT NULL CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED')),
  note text CHECK (char_length(note) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (previous_status <> status OR note IS NOT NULL)
);

CREATE INDEX support_activity_ticket_idx ON support_activity (ticket_id, created_at);

CREATE FUNCTION rr_support_activity_is_append_only() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  RAISE EXCEPTION 'Support activity is append-only';
END;
$$;

CREATE TRIGGER support_activity_is_append_only
BEFORE UPDATE OR DELETE OR TRUNCATE ON support_activity
FOR EACH STATEMENT EXECUTE FUNCTION rr_support_activity_is_append_only();

CREATE TRIGGER staff_access_decisions_are_append_only
BEFORE UPDATE OR DELETE OR TRUNCATE ON staff_access_decisions
FOR EACH STATEMENT EXECUTE FUNCTION rr_support_activity_is_append_only();

ALTER TABLE staff_access_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_activity ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON staff_accounts, staff_access_decisions, support_attachments, support_activity FROM PUBLIC;
DO $$
DECLARE
  api_role name;
BEGIN
  FOR api_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'service_role') LOOP
    EXECUTE format('REVOKE ALL ON public.staff_accounts, public.staff_access_decisions, public.support_attachments, public.support_activity FROM %I', api_role);
  END LOOP;
END;
$$;

COMMIT;
