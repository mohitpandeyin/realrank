BEGIN;

ALTER TABLE payment_success_sessions
  ADD COLUMN otp_request_id text,
  ADD COLUMN otp_last_sent_at timestamptz,
  ADD COLUMN otp_send_count integer NOT NULL DEFAULT 0 CHECK (otp_send_count BETWEEN 0 AND 3),
  ADD COLUMN otp_verify_count integer NOT NULL DEFAULT 0 CHECK (otp_verify_count BETWEEN 0 AND 5);

CREATE INDEX payment_success_sessions_otp_phone_idx
  ON payment_success_sessions (phone_e164, otp_last_sent_at)
  WHERE otp_last_sent_at IS NOT NULL;

CREATE TABLE owner_sessions (
  token_hash text PRIMARY KEY,
  owner_account_id uuid NOT NULL REFERENCES owner_accounts(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

ALTER TABLE owner_sessions ENABLE ROW LEVEL SECURITY;

COMMIT;
