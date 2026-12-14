#!/bin/sh
set -eu

RR_REPO_ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
RR_DB_VERIFY_DIR=$(mktemp -d "${TMPDIR:-/tmp}/realrank-db-verify.XXXXXX")
RR_DB_VERIFY_PORT=55439
RR_DB_VERIFY_STARTED=0
RR_DB_VERIFY_MODE=${RR_DB_VERIFY_MODE:-fresh}

rr_cleanup() {
  if [ "$RR_DB_VERIFY_STARTED" -eq 1 ]; then
    pg_ctl -D "$RR_DB_VERIFY_DIR/data" -m fast -w stop >/dev/null 2>&1 || true
  fi
  rm -rf "$RR_DB_VERIFY_DIR"
}
trap rr_cleanup EXIT INT TERM

while pg_isready -q -h 127.0.0.1 -p "$RR_DB_VERIFY_PORT"; do
  RR_DB_VERIFY_PORT=$((RR_DB_VERIFY_PORT + 1))
done

initdb -D "$RR_DB_VERIFY_DIR/data" -A trust -U postgres --no-locale >/dev/null
pg_ctl -D "$RR_DB_VERIFY_DIR/data" -o "-h 127.0.0.1 -p $RR_DB_VERIFY_PORT -F" -w start >/dev/null
RR_DB_VERIFY_STARTED=1
createdb -h 127.0.0.1 -p "$RR_DB_VERIFY_PORT" -U postgres realrank_verify

if [ "$RR_DB_VERIFY_MODE" = "upgrade" ]; then
  for RR_MIGRATION in "$RR_REPO_ROOT"/db/migrations/000[1-4]_*.sql; do
    psql -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -p "$RR_DB_VERIFY_PORT" -U postgres -d realrank_verify -f "$RR_MIGRATION" >/dev/null
  done

  psql -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -p "$RR_DB_VERIFY_PORT" -U postgres -d realrank_verify -f "$RR_REPO_ROOT/db/seeds/development.sql" >/dev/null

  for RR_MIGRATION in "$RR_REPO_ROOT"/db/migrations/*.sql; do
    case "${RR_MIGRATION##*/}" in 000[1-4]_*) continue ;; esac
    psql -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -p "$RR_DB_VERIFY_PORT" -U postgres -d realrank_verify -f "$RR_MIGRATION" >/dev/null
  done
elif [ "$RR_DB_VERIFY_MODE" = "fresh" ] || [ "$RR_DB_VERIFY_MODE" = "backup" ]; then
  for RR_MIGRATION in "$RR_REPO_ROOT"/db/migrations/*.sql; do
    psql -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -p "$RR_DB_VERIFY_PORT" -U postgres -d realrank_verify -f "$RR_MIGRATION" >/dev/null
  done

  psql -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -p "$RR_DB_VERIFY_PORT" -U postgres -d realrank_verify -f "$RR_REPO_ROOT/db/seeds/development.sql" >/dev/null
else
  echo "Unknown RR_DB_VERIFY_MODE: $RR_DB_VERIFY_MODE" >&2
  exit 2
fi

RR_DB_VERIFY_NAME=realrank_verify
if [ "$RR_DB_VERIFY_MODE" = "backup" ]; then
  pg_dump -h 127.0.0.1 -p "$RR_DB_VERIFY_PORT" -U postgres -Fc -f "$RR_DB_VERIFY_DIR/fixture.dump" realrank_verify
  createdb -h 127.0.0.1 -p "$RR_DB_VERIFY_PORT" -U postgres realrank_restore
  pg_restore -h 127.0.0.1 -p "$RR_DB_VERIFY_PORT" -U postgres --exit-on-error -d realrank_restore "$RR_DB_VERIFY_DIR/fixture.dump"
  RR_DB_VERIFY_NAME=realrank_restore
  echo "Restored disposable Realrank backup"
fi

PGHOST=127.0.0.1 PGPORT=$RR_DB_VERIFY_PORT PGUSER=postgres PGDATABASE=$RR_DB_VERIFY_NAME \
  "$RR_REPO_ROOT/db/tests/concurrency.sh"

psql -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -p "$RR_DB_VERIFY_PORT" -U postgres -d "$RR_DB_VERIFY_NAME" -f "$RR_REPO_ROOT/db/tests/schema_smoke.sql"

if [ "${RR_TEST_PAYMENT_DB:-0}" = "1" ]; then
  cd "$RR_REPO_ROOT"
  APP_ENV=test DATABASE_SSL=false DATABASE_URL="postgresql://postgres@127.0.0.1:$RR_DB_VERIFY_PORT/$RR_DB_VERIFY_NAME" \
    pnpm exec vitest run --no-file-parallelism tests/unit/payment-status.test.ts tests/unit/support.test.ts tests/unit/portfolio-review.test.ts tests/unit/entity-review.test.ts tests/unit/payment-review.test.ts tests/unit/city-review.test.ts tests/unit/team-review.test.ts tests/unit/payment-reversal.test.ts tests/unit/profile-social.test.ts
fi

# A production-build browser suite against the same disposable database. All
# external provider settings are isolated and no real credentials are loaded.
if [ "${RR_TEST_E2E_DB:-0}" = "1" ]; then
  cd "$RR_REPO_ROOT"
  APP_ENV=test DATABASE_SSL=false DATABASE_URL="postgresql://postgres@127.0.0.1:$RR_DB_VERIFY_PORT/$RR_DB_VERIFY_NAME" \
    RR_E2E_SEEDED=1 REALRANK_INDEXING_ENABLED=false RAZORPAY_LIVE_ENABLED=false \
    RAZORPAY_KEY_ID=rzp_test_ui_fixture RAZORPAY_KEY_SECRET=ui-fixture RAZORPAY_WEBHOOK_SECRET=ui-fixture \
    MSG91_WIDGET_ID=ui-fixture MSG91_AUTH_KEY=ui-fixture \
    MSG91_WHATSAPP_WIDGET_ID=ui-whatsapp-fixture MSG91_WHATSAPP_AUTH_KEY=ui-fixture \
    STAFF_SUPABASE_URL=https://ui-fixture.supabase.co STAFF_SUPABASE_PUBLISHABLE_KEY=ui-fixture \
    POSTHOG_QUERY_KEY='' POSTHOG_PROJECT_TOKEN='' POSTHOG_ENABLE_TEST_CAPTURE=false \
    R2_ACCOUNT_ID='' R2_PORTFOLIO_BUCKET='' R2_ACCESS_KEY_ID='' R2_SECRET_ACCESS_KEY='' \
    pnpm exec playwright test
fi
