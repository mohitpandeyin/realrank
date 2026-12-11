BEGIN;
ALTER TABLE staff_accounts ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE staff_accounts ADD COLUMN session_valid_after timestamptz;
CREATE TRIGGER staff_accounts_set_updated_at BEFORE UPDATE ON staff_accounts
FOR EACH ROW EXECUTE FUNCTION rr_set_updated_at();

ALTER TABLE staff_access_decisions
  ADD COLUMN action text NOT NULL DEFAULT 'APPROVE' CHECK (action IN ('APPROVE','REJECT','REQUEST_INFO','CHANGE_ROLE','DISABLE','REACTIVATE','REQUIRE_SIGN_IN')),
  ADD COLUMN previous_role text CHECK (previous_role IN ('reviewer','finance','administrator')),
  ADD COLUMN previous_status text CHECK (previous_status IN ('PENDING','ACTIVE','DISABLED')),
  ADD COLUMN status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('PENDING','ACTIVE','DISABLED')),
  ADD COLUMN reason text CHECK (reason IS NULL OR char_length(btrim(reason)) BETWEEN 1 AND 1000);
ALTER TABLE staff_access_decisions ALTER COLUMN created_at SET DEFAULT clock_timestamp();
CREATE INDEX staff_access_decisions_staff_idx ON staff_access_decisions(staff_id,created_at DESC);
COMMIT;
