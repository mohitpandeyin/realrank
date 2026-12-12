# Realrank release and incident runbook

Status: staging-validated application procedures; production provider settings, contacts and recovery targets still require approval. This runbook does not authorize production activation.

## Release checklist

1. Identify the target environment, Git commit, previous healthy deployment, and applied migration versions. Use an isolated test database, provider accounts and credentials for Preview.
2. Run `pnpm validate` followed by `pnpm test:e2e:seeded`. Review CI, dependency alerts and any unresolved regressions. Do not use development fixtures against hosted production data.
3. Verify a recoverable backup before applying any high-risk migration. Apply ordered, additive SQL migrations before deploying code that needs them. Do not edit already-applied migrations.
4. On Preview, verify the public homepage/profile, owner sign-in and editing, photo upload/publishing, staff sign-in with MFA, and protected support attachment. Exercise checkout, webhook delivery/replay and Rank reconciliation with test payments only.
5. For production, confirm legal and financial sign-off, approved city-slot fee, distinct provider credentials, canonical domain, backup/recovery targets, monitoring and on-call ownership. Keep `RAZORPAY_LIVE_ENABLED=false` and `REALRANK_INDEXING_ENABLED=false` until separately approved.
6. Record the release commit, environment, migration versions, checks, approver and rollback target in the release record. Verify public routes and webhook delivery after deployment.

## Monitoring and first response

The existing `GET /api/health` checks application HTTP availability only. It is intentionally public and exposes no database, provider or credential details. It cannot establish transaction health.

| Signal | First response |
| --- | --- |
| Health/availability failures or sustained server errors | Check the deployed commit, runtime logs, database connection and recent changes. |
| Captured Razorpay payment not reflected in Rank or city access | Compare gateway order/payment IDs, signature-verified webhook evidence, allocations and immutable ledger. Never add Rank manually to compensate for unverified evidence. |
| Duplicate or failed webhook, refund or dispute | Preserve the original event and retry/inspect through the approved provider workflow. Escalate ambiguous or partial reversals to finance. |
| OTP delivery failures | Check the existing [MSG91 troubleshooting guide](msg91-otp-troubleshooting.md), provider status and rate limits; never bypass verification. |
| Media or support attachments missing | Check R2 object metadata, access controls and database references without downloading private data to an unapproved location. |
| Analytics unavailable | Check isolated PostHog project credentials and query status; keep transactional features independent of analytics. |
| Unauthorized staff activity or lost authenticator | Disable the affected staff account through another administrator, preserve audit evidence, then follow reviewed identity and provider factor-recovery procedures. Require a fresh login before restoring access. |

Configure and test external availability alerts and error monitoring before public launch. Designate owners for finance, security and operations and agree alert thresholds. Record only sanitized identifiers in incident reports; never paste OTPs, tokens, session cookies, credentials or raw personal data.

## Backup and recovery

- Local rehearsal: `pnpm db:verify:backup` applies migrations, loads synthetic fixtures, dumps and restores to a separate temporary database, then runs ranking concurrency and schema checks. This verifies the procedure locally, not a hosted recovery guarantee.
- Agree production recovery-point and recovery-time targets and backup retention with the business. Verify database backup availability and recovery in an isolated target, plus access to required private media and authentication configuration. Treat backup contents as sensitive production data.
- Compare restored schema, entity/city counts, latest expected payment and allocation records, Rank ledger totals, ownership and private media references. Record timestamps and results. Do not restore over a working production database as part of a drill.

## Rollback rehearsal

- Deploy two compatible revisions to staging, record the baseline, restore the previous revision, verify essential public and protected routes, then restore the latest revision.
- Check that signed Test Mode events remain accepted and idempotent across any rollback target before using it for a payment-enabled environment.
- If a release threatens payment correctness, disable new live checkout without disabling verified incoming webhooks; reconcile pending payments before reopening. Select a previously verified compatible deployment. Prefer forward fixes for database schema and preserve all payment and audit history.
- Record the rollback time, result, pending payment evidence and follow-up actions. The hosted rollback rehearsal remains a launch gate.

## Sign-off

See [progress.md](../progress.md) for the current acceptance evidence and outstanding decisions. Neither this runbook nor a green local test suite alone is sufficient to enable live checkout or indexing.
