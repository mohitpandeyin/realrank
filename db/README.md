# Realrank database

This directory contains the pre-build PostgreSQL contract for Realrank. It targets PostgreSQL 15+ and is compatible with a Supabase-hosted PostgreSQL database.

## Migration order

1. `0001_identity_and_catalog.sql` — owners, entities, canonical cities and property/discovery lookups.
2. `0002_coverage_payments_and_ranking.sql` — city coverage, checkout/payment allocation and the append-only Rank ledger.
3. `0003_portfolio.sql` — generic portfolio items plus optional Project, media, configuration, registration and taxonomy extensions.
4. `0004_integrity_views_and_security.sql` — cross-table validation, cached Rank-total maintenance, public ranking views, indexes and secure-by-default row-level security.
5. `0005_payment_ownership_and_security.sql` — concurrency-safe Rank totals, payment-allocation idempotency, ownership-onboarding sessions, phone-verification invariants and explicit public-view columns.
6. `0006_checkout_status_access.sql` — hashed checkout-status credentials for new orders. Apply before deploying the payment-status code.

7. `0007_onboarding_otp.sql` — onboarding OTP challenges.
8. `0008_owner_sign_in.sql` — owner sign-in and session handling.
9. `0009_portfolio_review.sql` — portfolio review state.
10. `0010_owner_city_reassignment.sql` — owner city reassignment.
11. `0011_paid_city_activation.sql` — paid city slots and activation.
12. `0012_support_tickets.sql` — support requests.
13. `0013_support_operations.sql` — support operations and attachments.
14. `0014_staff_portfolio_review.sql` — staff portfolio moderation.
15. `0015_staff_entity_review.sql` — staff entity moderation.
16. `0016_staff_payment_review.sql` — immutable payment-review evidence.
17. `0017_staff_city_review.sql` — city catalogue decisions.
18. `0018_staff_lifecycle.sql` — staff access and session lifecycle.
19. `0019_portfolio_revisions.sql` — private revisions of published portfolio items, atomic approval into canonical items.

The sequence is additive: later migrations add tables, constraints, indexes, functions and views. They do not rename or drop customer data. A legacy import must retain its original values in the dedicated legacy columns until owners confirm ambiguous mappings.

## Development fixtures

`seeds/development.sql` implements the records specified in [`docs/representative-seed-data.md`](../docs/representative-seed-data.md). It is deterministic, fictional and development-only. Never run it against production.

## Local verification

Run:

```sh
./scripts/verify_database.sh
```

The script creates a temporary local PostgreSQL cluster, applies every migration in filename order, loads the development fixtures and runs `tests/schema_smoke.sql`. It removes the temporary cluster when finished.

To verify the additive upgrade path from the checkpoint schema and fixtures, run:

```sh
RR_DB_VERIFY_MODE=upgrade ./scripts/verify_database.sh
```

Both modes also run concurrent Rank-contribution and category-cap checks against the temporary database.

Use `pnpm db:verify:backup` to rehearse a custom-format dump and restore into a separate disposable database, followed by the same smoke and concurrency checks. Use `RR_TEST_PAYMENT_DB=1 pnpm db:verify` for the application database integration suite. Both are included in `pnpm validate`. No real customer data is required.

After `pnpm build`, use `pnpm test:e2e:seeded` for the production-build browser suite on a disposable database. The browser runner overrides provider settings with synthetic test values.

See the [release and incident runbook](../docs/release-operations.md) for hosted recovery and rollout requirements.

Application migrations should eventually be generated and tracked by Drizzle, but these SQL files remain the authoritative pre-build schema contract. Do not let an ORM silently weaken database checks or replace the immutable payment/Rank ledgers with mutable totals.
