BEGIN;

ALTER TABLE pending_checkouts ADD COLUMN status_token_hash text UNIQUE
  CHECK (status_token_hash IS NULL OR status_token_hash ~ '^[0-9a-f]{64}$');

COMMIT;
