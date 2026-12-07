BEGIN;

CREATE TABLE owner_sign_in_challenges (
  token_hash text PRIMARY KEY,
  owner_account_id uuid NOT NULL REFERENCES owner_accounts(id) ON DELETE CASCADE,
  phone_e164 text NOT NULL CHECK (phone_e164 ~ '^\+91[6-9][0-9]{9}$'),
  provider_request_id text,
  attempts smallint NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 5),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

CREATE INDEX owner_sign_in_phone_recent_idx
  ON owner_sign_in_challenges (phone_e164, created_at DESC);

ALTER TABLE owner_sign_in_challenges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON owner_sign_in_challenges FROM PUBLIC;

COMMIT;
