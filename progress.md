# Realrank implementation progress

**Last updated:** 17 December 2026

**Current branch:** `codex/milestone-2-owner-profile`

**Current milestone:** Milestone 6 — Launch hardening

**Current slice:** Milestone 6 — WhatsApp-first OTP staging acceptance, final quality and operational launch gates

## Resume here

- Release `bdbae73` follows the owner wireframe’s direct publication flow. The entity’s single linked account can publish new projects and save edits immediately. Existing private projects can be published, and saved revisions are applied to their original project URLs. Locally, a signed-out visitor could see the new project and photo immediately, then see the edited title and replacement photo at the same URL. The production build, 23 database integration tests and 66 browser tests passed. No new migration is required.
- `bdbae73` passed acceptance on [staging.realrank.in](https://staging.realrank.in/) ([Vercel Preview deployment](https://vercel.com/mohitpandeyins-projects/realrank/9aZzajo3P5k3apKG4RV8Ucd47JoD)). Using the linked Test Realty creator account, published a new project with a 320 × 240 R2 photo and opened it immediately on the public project page. Rotated the photo and selected **Save changes**. The replacement rendered at 240 × 320 at the same URL after reload. The database showed `PUBLISHED`, no review submission and no revision row. Archived the synthetic project and verified it disappeared from the profile. The staging public route was checked within Vercel’s protected Preview. The release was initially deployed directly through Vercel CLI because GitHub was unreachable. The retry succeeded on 17 December 2026 and the remote `codex/milestone-2-owner-profile` branch was verified at `bdbae73`.
- Full local project photo acceptance passed. On desktop, uploaded three images, cropped and rotated two of them, reordered the gallery and confirmed the saved dimensions and cover after reload. In a mobile Chromium viewport, replaced one image, removed another and reordered the remaining two. Both images and the new cover persisted after reload, the retired photo URLs returned 404, and the draft stayed private. Archived the disposable test draft.
- Run `pnpm dev:local` for hot reload with persistent sample data. Open [the local app](http://127.0.0.1:3000/) or [the sample owner account](http://127.0.0.1:3001/owner). The launcher uses PostgreSQL from your PATH, applies pending migrations and seeds a private local database on its first run. It stores uploaded images under `.realrank-local/media/` and keeps payments, OTP and analytics disabled. Verified that a project photo survived reload, an anonymous draft photo request returned 404, and the local profile photo endpoint served a 400 × 400 WebP. Hosted deployments continue to use R2.
- Staging release `074c92f` removes Target city from the Rank top-up and creates an entity-wide checkout without a city allocation. The optional #1 shortcut estimates across active cities. The historical Test Realty QA note stays in staff audit history and is excluded from the owner view. Verified the amount stepper, four city positions, and absence of the QA notice and city selector on the signed-in staging profile. All 23 local database integration tests and 66 browser tests passed, including simulated capture of the shared top-up. No live payment or schema change was needed.
- The photo-first project editor and white outlined profile actions are deployed in `36073b7` on [staging.realrank.in](https://staging.realrank.in/). Vercel lists the custom hostname on the ready Preview deployment from `codex/milestone-2-owner-profile`. Verified the Indore homepage and the owner sign-in entry on the custom hostname. The build and all 66 seeded local browser tests passed, including the profile button styling. No new database migration was needed.
- Project photo editing passed staging acceptance in `707e4f3` ([Vercel deployment](https://vercel.com/mohitpandeyins-projects/realrank/Hu1LXEcTmekmNb5LeQ2iLAsc9Yd4)). Migration `0020` is applied to realrank-staging. Verified the new constraint, restricted approval functions and unchanged inventory counts immediately after migration. On desktop, selected, reordered, cropped and rotated photos before saving a new Test Realty draft through live R2. At 390 px, replaced and removed saved photos and submitted the draft privately. Approved the fixture through the database operator workflow and verified its 96 × 128 photo publicly. Rotated that stored photo in a private revision, confirmed the old photo stayed public until approval, and verified the approved 128 × 96 replacement at the same public URL. Archived the synthetic project. Staging approval used the documented database operator workflow because the staff browser required sign-in. The 66 local browser and 23 database integration tests passed.
- Project photo upload rechecked on the owner-profile staging Preview. The private **Staging QA — Project photo upload** draft on Test Realty accepted a JPEG and PNG in a mixed batch and kept both attachments after reload. The 1900 × 950 cover rendered at 1600 × 800. A file over 5 MB was rejected before upload, and malformed image data was rejected during processing. The draft remained absent from the public profile, the existing approved project still loaded its photo, and the picker fit at 390 px. The QA draft remains private and unsubmitted. Current gaps include photo selection before saving a draft, crop/rotate or reorder controls, owner removal/replacement, and distinct failure messages for each file in a mixed batch.
- The deployed profile photo editor includes pinch-to-zoom and a 3 MB original file limit. Confirmed the 3 MB label on staging. The local browser suite covered two-finger zoom and rejection above the limit.
- The profile photo crop editor passed staging acceptance on the owner-profile Preview (`3cefeb1`, [Vercel deployment](https://vercel.com/mohitpandeyins-projects/realrank/EPBXGxZc4j9NsaRvGS4wD8qoK7vB)). At 1440 × 900 and 390 × 844, verified with two asymmetric fixtures that dragging changed the crop, zoom enlarged it, rotation turned the framing, and **Fit whole image** preserved the full image. Saved both changes through R2 and confirmed each new 400 × 400 avatar loaded on the owner and public Test Realty profiles. Removed the test photo and confirmed both profiles returned to initials. The editor accepts originals up to 8 MB, sends the prepared crop, and caps stored WebP files at 200 KiB. The production build, database checks and all 66 seeded browser tests passed.
- Profile photo editing passed browser acceptance on the owner-profile staging Preview (`dc610bc`, [Vercel deployment](https://vercel.com/mohitpandeyins-projects/realrank/BYjzfGus44YqcLYJgnNEzurKoCzs)). In **My Profile → Edit profile**, uploaded a 72 × 48 synthetic PNG to Cloudflare R2 and verified it rendered on the owner and public Test Realty profiles. Replaced it with a 64 × 80 synthetic JPEG and verified both profiles rendered the new image URL. Removed the replacement and verified both profiles returned to initials after reload. Test Realty is back to its original no-photo state. No migration was needed.
- Use the existing branch above and [staging.realrank.in](https://staging.realrank.in/). The Vercel branch Preview and the custom staging hostname track the same branch.
- Read AGENTS.md, this file, and the relevant feature documentation. Consult the approved wireframes only for the current slice.
- Latest verified staging application code: `c7afb16`, including the corrected default/remembered-city homepage (`b39143b`), standalone teaser, and 60 passing seeded browser regressions. The full MVP UI/UX audit, authenticated admin mobile gutter fix and payment/SEO safeguards were verified earlier. Payments, Cities, Team, Entities and portfolio moderation have passed authenticated staging acceptance. Subsequent commits contain documentation and the standalone static-export script.
- Public [realrank.in](https://realrank.in/) hosts the coming-soon teaser on Netlify Free. The full application is a staging MVP on the Vercel Preview environment with live payments and search indexing disabled.
- Staff portfolio review has passed staging acceptance. The synthetic `Staging QA — Portfolio review` item is published on [Test Realty](https://realrank-git-codex-milestone-2-o-060731-mohitpandeyins-projects.vercel.app/entity/test-realty-24585a5f), including its existing photo.
- Milestone 5 accepted: real authenticated staff reviewed an existing Test Mode city-slot payment, temporarily reviewed/blocked/restored Ujjain, and exercised Team lifecycle with an isolated synthetic account. Test Realty still has ₹2,010 Rank and four cities. The QA staff record is disabled and has no Supabase Auth identity. No live gateway refund or production data change occurred.
- Migrations 0016, 0017 and 0018 are applied on staging; do not reapply. The current launch-hardening changes require no new migration.
- Next tasks: finalize legal/production inputs, complete the financial and operational launch gates below, and finish performance, manual accessibility/real-device review, and final user acceptance. Keep live checkout and indexing disabled until explicit launch approval.
- Financial decisions still needed: partial/mixed allocation refunds, refunded paid-slot entitlement/access, and public visibility when all Rank credit is reversed. Full single Rank allocation refunds and confirmed full chargebacks are supported; partial/mixed or conflicting evidence is retained for finance review without guessing an allocation. Configure the Razorpay refund/dispute event subscriptions and verify genuine provider Test Mode delivery before live payment activation.
- Keep work scoped to one end-to-end slice, use targeted tests while editing, run release checks before publishing, and record deployment and verification results here. A fresh chat can resume from this section without repeating the full conversation.

## Completed

- [x] Pre-development product and wireframe review
- [x] Final implementation blueprint approved
- [x] Milestone 0 Next.js foundation
- [x] Public, transaction, owner and admin route shells
- [x] PostgreSQL/Drizzle schema mapping
- [x] Additive payment, ownership and ranking-integrity migration
- [x] Unit, database, build and responsive browser checks
- [x] Locked Indore discovery homepage rendered from PostgreSQL
- [x] Stable primary and More discovery filters with filtered ranking positions
- [x] Responsive entity cards, quiet Contact action and compact Claim action
- [x] Floating List your Entity action after the hero leaves the viewport
- [x] Empty, missing-description, long-name and tied-rank handling
- [x] Discovery slice approved for incremental continuation
- [x] Listing-entry and server-calculated Rank quote slice

## In progress

- [x] Applied the staging database migrations and verified seven ranked Indore fixtures
- [x] Added the Next.js framework preset to the staging branch for Vercel Preview builds
- [x] Verified Razorpay Test Mode on staging: ₹10 captured, one processed webhook, one Rank contribution, and the test listing visible at Indore #8
- [x] Added browser-bound payment status and a short-lived, capture-gated onboarding session
- [x] Applied migration 0006 to the staging database
- [x] Verified a fresh staging test payment reached Payment confirmed and opened Complete your profile with the masked phone number

## Listing-entry slice completed

- [x] Restored the locked listing form inside the homepage hero
- [x] Validated entity name, Indian mobile number and whole-rupee Rank Amount on the server
- [x] Kept free-form amount entry while stepping `+ / −` to adjacent ₹10 values
- [x] Calculated estimated position from fresh PostgreSQL ranking data
- [x] Routed entity Claim actions back to the shared listing form
- [x] Validated desktop, mobile, keyboard and error states

## Razorpay Test slice completed

- [x] Added server-only Razorpay Orders adapter with no browser secret exposure
- [x] Revalidated current Rank position before creating every order
- [x] Opened Razorpay Checkout directly from the homepage action without a review screen
- [x] Added raw-body HMAC webhook verification and gateway-event idempotency
- [x] Fulfilled captured payments atomically into entity, city listing and Rank ledgers
- [x] Confirmed repeated delivery and different event IDs cannot credit Rank twice
- [x] Added safe environment placeholders without committing credentials

## Locked implementation decisions

- Keep the existing foundation; do not restart from a basic scaffold.
- Build and validate in vertical slices. The user will review after the MVP is complete.
- PostgreSQL remains authoritative for public ranking data and transactional state.
- Server Components remain the default; browser code is added only for real interaction.
- Use MSG91 behind an `OtpProvider` boundary rather than coupling account logic to its API.
- Use managed MSG91 SMS OTP as the dependable launch baseline.
- WhatsApp OTP is required for launch, with SMS as a direct secondary choice. Provider/Meta eligibility and genuine delivery must be verified before production; preserve SMS-only staging operation until the WhatsApp widget is ready.
- Do not build or store a custom OTP implementation in Realrank.

- Keep CSS Modules and Realrank tokens and controls. Use Server Components by default and individual Radix Primitives where needed. Tailwind CSS and shadcn/ui are excluded.
- Share the approved public and owner profile layout. Check both views against the wireframes at 320px, 375px and desktop.
- Start profile implementation on `codex/milestone-2-owner-profile` from the verified payments-and-OTP branch. See the [approved UI architecture](docs/final-implementation-blueprint.md#approved-ui-architecture).

## Next slices after discovery approval

1. Payment status and one-time ownership onboarding session.
2. MSG91 test OTP adapter, verification limits and owner session.
3. Profile completion handoff for the verified owner.

## Deferred

- Production MSG91 and Meta onboarding credentials
- Production WhatsApp authentication eligibility confirmation (required launch gate, not a deferred feature)
- Production Razorpay, storage, analytics and monitoring credentials
- Portfolio, city management, Insights, support and admin operations

## Validation log

| Date        | Scope                                            | Result |
| ----------- | ------------------------------------------------ | ------ |
| 16 Nov 2026 | Milestone 0 full validation                      | Passed |
| 16 Nov 2026 | Discovery lint, types and unit tests             | Passed |
| 16 Nov 2026 | Fresh and upgrade database verification          | Passed |
| 16 Nov 2026 | Mobile and desktop browser journeys (16 checks)  | Passed |
| 16 Nov 2026 | Production build and client-bundle scan          | Passed |
| 16 Nov 2026 | Seeded visual review at 320px, 375px and desktop | Passed |
| 16 Nov 2026 | Listing-entry unit tests                         | Passed |
| 16 Nov 2026 | Listing-entry mobile and desktop journeys        | Passed |
| 16 Nov 2026 | Seeded PostgreSQL Rank quote                     | Passed |
| 16 Nov 2026 | Listing-entry production build and bundle scan   | Passed |
| 16 Nov 2026 | Razorpay adapter and signature unit tests        | Passed |
| 16 Nov 2026 | Signed capture and duplicate-webhook simulation  | Passed |

## MSG91 OTP Widget

- Confirmed the widget is active with the default SMS template and four-digit codes. The form also accepts six digits for widgets configured with longer codes.
- Added the server-only provider adapter and staging environment placeholders.
- Connected SMS verification to captured-payment onboarding. PostgreSQL enforces resend and verification limits, consumes the onboarding session, and creates a verified owner session.
- Verified the migration and capture-to-owner flow against disposable PostgreSQL with simulated MSG91 responses, including duplicate sends, mismatched phone numbers, and replay.
- Applied migration 0007 to realrank-staging and verified both MSG91 variables are scoped to Vercel Preview. Verified live SMS delivery and owner access on staging after moving Vercel Functions to Mumbai (`bom1`). See the [MSG91 troubleshooting guide](docs/msg91-otp-troubleshooting.md).

## Milestone 2 · Profile completion

- Built a shared public and owner identity view with the approved profile hierarchy and owner-only edit controls.
- Verified owners can edit a listing name, optional description, and one to three entity-wide discovery categories. The server checks ownership on save, preserves the listing URL, and keeps existing category selection timestamps.
- Public profiles require published and approved status. Owners can preview their live listing and switch between listings when their account owns more than one.
- This slice covers profile identity and editing. Portfolio, social links, city controls, the inline Index, and returning-owner sign-in are follow-up slices.

### Returning-owner SMS sign-in

- Added SMS sign-in at `/access` for owners with an active account and a verified phone. Successful verification creates an owner session and opens `/manage` without a new checkout.
- Added migration `0008_owner_sign_in.sql` for browser-bound, expiring challenges, with a 60-second send cooldown, up to three sends per number per hour, and up to five verification attempts per challenge.
- Applied migration 0008 to the staging database and verified row-level security. User verified live SMS sign-in on the owner-profile Preview and reached `/manage` without another checkout.

### Post-payment verification confirmation

- Restored the payment banner and the dedicated **Number verified** screen. It requires the verified owner session and the matching recently completed payment session.
- **Complete profile** opens the editor for the listing from that payment. **View public listing** opens a published listing in a separate tab. Live Preview verification is pending.
- On 8 Dec 2026, the user reported reaching **Number verified** on `staging.realrank.in`. The signed-in `/manage` page was verified on that domain and still serves the profile placeholder. The owner-profile Preview remains the target for testing the new editor and confirmation actions together.
- On the owner-profile Preview, verified that Test Realty loads in the signed-in owner view with **Edit profile** and **View public listing**, and that the public page displays **Phone verified** and all three selected categories. The checkout and save actions were not replayed during this check.
- The user confirmed that saving a profile edit on the owner-profile Preview updates the public listing. Owner-to-public profile editing passed user acceptance testing.

### Profile UI alignment

- Matched the shared profile identity to the approved public and owner wireframes for width, gutters, avatar, title, verification, category spacing and outlined owner actions. Matched the fixed owner navigation and current-page styling.
- Verified the public and signed-in profile routes against local fixtures at 320, 375, 768 and 1440px, including a long name, dialog dismissal and fixed navigation. Production build, typecheck, targeted lint and unit tests passed. Repository-wide lint still reports warnings in the unrelated modernize hook.

### Portfolio foundation

- Added a shared responsive grid for approved public projects and owner portfolio items. Existing items retain their URLs and lead to the public item detail route.
- Owners can create and edit private project drafts. Server writes check the active owner session and entity ownership. Public reads require approval and publication on both the item and the entity.
- Verified with a disposable PostgreSQL database that an owner can create and edit a draft, the draft stays private, and an approved project opens at its existing detail URL. Checked the two-column mobile grid and three-column desktop grid at 320, 375, 768 and 1440px.
- Added optional city and locality to the composer. The city selector uses the entity’s active cities, and the server rechecks eligibility when saving.
- Added optional category, dependent property type and purpose, and area under **Add more details**. The database preserves the submitted unit and stores canonical square metres. Approved detail pages display the available facts.
- Added supported residential room configurations and multi-select plot use. Both are displayed as facts on approved public items.
- Added draft submission with an active-city check, owner-visible return reasons, and an audited operator approval path. Tested submission, return, editing, re-submission and approval against local PostgreSQL.
- Implemented optional multi-photo uploads on saved drafts with private R2 objects, capped image dimensions, WebP conversion and approval-gated access. Live upload verification is pending private R2 bucket configuration. See [Portfolio operations](docs/portfolio-operations.md).
- The staff review UI remains part of the admin milestone.

### City discovery and owner position

- Added canonical live-city and category routes and switched the homepage to a live-city chooser when two or more cities are live. Unknown routes return 404. City and category pages remain `noindex` until the launch content threshold is set.
- City filters and claim links stay within the selected city. The hero uses the city-wide leader for the #1 amount even when the index is filtered.
- Added an owner-only Realrank Index below Portfolio, using the shared Rank total and each active city’s public position. Owner top-ups, city-slot management, and self-service city opening remain in Milestone 3.
- Verified the one- and two-city homepage behavior, category routing, unknown routes, and mobile layout with seeded PostgreSQL.
- Created the private `realrank-staging-portfolio` R2 bucket. Confirmed PUT CORS for `staging.realrank.in` and the owner-profile branch alias, and a one-day lifecycle rule scoped to `pending/`. The live upload test remains pending.
- Applied migration `0009` to Supabase staging. Supabase had granted direct execution through its default grants. Revoked those grants in staging and added explicit revocation to the migration. Verified `anon`, `authenticated`, and `service_role` are denied execution.
- Added owner assignment to already-live cities using an unused included slot. Concurrent assignments serialize per entity and do not touch the Rank ledger. A two-request browser test confirmed that only one city could take the last included slot. Paid slots and opening new cities remain pending.
- Saved the bucket-scoped R2 credentials as owner-profile Preview secrets. On Vercel deployment `9fD8Di7QwJgiWLWMN4vuh24q44ad`, a generated 64 × 48 JPEG uploaded through My Profile and reloaded from storage on the private staging draft. The public listing omitted the draft and a request without an owner session to its media endpoint returned 404. The QA draft remains private.
- Implemented city correction to an already-live city using the same entitlement. The write ends the prior listing, records an append-only audit event, and leaves Rank credit intact. The owner must first update any Portfolio items linked to the former city. Applied migration `0010` to Supabase staging and verified audit protections. The owner UI is deployed through the owner-profile Preview.

### Rank top-ups

- Added an inline owner top-up below the city positions. It supports whole-rupee entry, ₹10 stepping, and an estimated first-place amount for each eligible city. An outdated target quote is rejected before checkout.
- A confirmed capture adds credit once to the existing entity’s shared Rank total, retains its city slots, and returns the owner to their Index without a new onboarding session.
- Verified stale-quote and authorization checks, duplicate event delivery, and the existing new-listing flow against disposable PostgreSQL. Checked the controls at 320, 375 and 1440px.
- Deployed `482b2e2` to the owner-profile Preview. A ₹10 Razorpay Test Mode payment on Test Realty reached Payment confirmed and raised the shared Rank total from ₹2,000 to ₹2,010 while retaining Indore #1 and one included city slot in use.

### Self-service city opening

- Added server-side catalog search and an Add a city chooser. Results include recognized cities without a live index and exclude suspended, inactive or review-held records. Checkout rechecks the city server-side. The city activates atomically once the capture transaction has recorded a matching contribution and published listing.
- Applied migration `0011` on Supabase staging and deployed `bb21c1c` to Preview. A ₹10 Razorpay Test Mode checkout opened Ujjain and placed the QA entity at #1. Confirmed the city appeared in the homepage chooser, the city index was `noindex`, and the payment handoff reached Complete your profile. No SMS was sent to the fixture number.
- Verified the chooser at 320, 375 and 1440px. Typing alone cannot start checkout, changing the search clears the selection, and Escape closes the dialog from the search field.

### Paid city slots

- Added the paid-slot checkout after all available slots are in use. Checkout uses a server-configured price and itemizes the fee as `CITY_SLOT_PURCHASE`. Confirmed capture creates a reusable entitlement without adding Rank credit. If the selected city becomes unavailable during checkout, the paid slot remains available for a different live city.
- Verified the fourth slot, duplicate-event safety, unchanged Rank total and no repeat onboarding against disposable PostgreSQL. Fixed a returning-owner verification race found by the same suite by checking the active provider request under lock.
- Scoped the ₹10 Test Mode fee to the owner-profile Vercel Preview branch. The live fee remains unset pending product approval.
- Verified a ₹10 Razorpay Test Mode capture on the owner-profile Preview. Test Realty had four active cities after checkout, including Jaipur, and its shared Rank total stayed at ₹2,010.

### Help & Support

- Replaced the Help placeholder with a combined FAQ and reporting page. A successful submission returns a support reference. Payment links attach checkout context only when the browser can access that checkout, and signed-in reports retain the verified owner account.
- The report migration adds private ticket storage. Staff handling and private screenshot uploads are pending.
- Verified locally that the payment context reveals the order field, other issue types hide it, and a browser submission returns a reference. The database test verified private table access and concurrent submission limits. Applied migration 0012 to Supabase staging with RLS enabled and API role grants revoked. Deployed the combined page in 4ca2537. Submitted a fixture payment issue in the staging browser and independently verified the returned reference resolved to an OPEN ticket.

### Staff support, attachments and owner Insights

- Added one optional support screenshot per ticket. Maximum 3 MB input. Actual images are decoded, resized and converted to WebP without metadata. The object stays in the private R2 bucket under `support/`; the staff download endpoint rechecks ticket access each time.
- Added an MFA-gated staff queue with Open, In progress and Resolved states, internal notes and append-only history. Reviewers see non-payment issues, Finance sees payment issues, and administrators see all issues and can approve pending staff identities. Direct customer replies and staff account revocation controls are follow-up operations work.
- Added owner-scoped PostHog Insights with profile views, project views, contact clicks, per-project breakdown, date presets, custom dates, and empty/unavailable states. Real provider credentials are pending. No demo values are shown.
- Applied migration 0013 to Supabase staging. Verified RLS is enabled and direct reads are revoked for all three API roles on staff accounts, decisions, support activity and attachments.
- Local typecheck, targeted lint, unit tests, fresh and upgrade DB fixtures, production build and client-bundle scan passed. DB tests covered reviewer/finance separation, concurrent resolution, immutable audit history and validated screenshot decoding.
- Staging staff setup requires `STAFF_SUPABASE_URL` and `STAFF_SUPABASE_PUBLISHABLE_KEY` scoped to Preview, confirmed email accounts, and one operator-approved bootstrap administrator. With staffing approved, create or confirm the intended Supabase Auth identity, have that person sign in once to create a pending row, verify the Auth UUID in the dashboard, and use the staging SQL Editor to mark only that identity `ACTIVE` with role `administrator`. The account holder then signs in and enrolls an authenticator. Subsequent approval is handled in Team.
- For live Insights testing, set the isolated PostHog region, project ID, project token and query-read key on Preview. On `APP_ENV=test`, opt in with `POSTHOG_ENABLE_TEST_CAPTURE=true` only for that isolated project.
- Deployed staff support, attachments and Insights to the owner-profile Preview in c6006c5. A browser submission of a generated PNG returned a real support reference. Supabase confirmed an OPEN ticket and a linked private WebP object. The browser was sent to staff access when opening the ticket without a staff session, and it could not open the attachment endpoint.
- Signed in as the staging owner, confirmed Insights opened for Test Realty, tested the custom date controls, and verified the honest unavailable state while PostHog is unconfigured. Provider-backed staff sign-in, authenticated screenshot download, and real Insights data remain pending.
- Verified the EU PostHog integration on the owner-profile staging Preview on 11 December 2026. A public visit to the Test Realty fixture generated one `entity_profile_viewed` event. PostHog showed the event, and owner Insights showed **Profile views 1**. Release 754ca47 corrected the unsupported date conversion while retaining Asia/Kolkata reporting boundaries.
- Verified the first staging staff identity has the active administrator role. Supabase showed no authenticator enrollment for that identity during the analytics check, so authenticated staff downloads remain unverified.
- Verified staff MFA end to end on 11 December 2026. An old sign-in tab first submitted an action from an earlier deployment and returned 409. Reloading the sign-in page let the approved staff account complete Realrank authenticator verification. The resulting session opened the protected QA ticket and downloaded its private screenshot as a valid 96 × 64 WebP.
- The first authenticated visit to the Support queue revealed that the raw database driver returned timestamp strings. Release 7fb7318 normalized ticket and activity timestamps. Typecheck, targeted lint and seeded database tests passed, and the deployed queue rendered the signed-in ticket list.

### Staff portfolio review

- Added reviewer/admin access to the pending portfolio queue at /admin, project details, authenticated private photo previews, mandatory reasons for returns and explicit approval/photo selection.
- Recorded the staff identity in the append-only review history using migration 0014 and the existing transactional review function. A stale submission cannot be approved or returned after resubmission, and finance staff cannot decide reviews.
- Applied migration 0014 to the staging database. Verified the audit trigger is enabled and public API execution is revoked.
- Local PostgreSQL integration tests passed for staff role checks, owner-visible return reasons, stale submissions, public approval with a photo and actor attribution. The existing staging Test Realty draft with an uploaded photo was submitted as Staging QA — Portfolio review. It was subsequently returned, corrected, re-submitted and published through the staging UI.
- Typecheck, targeted lint, 19 unit tests, database upgrade verification and the production build passed. Review queue deployment 187c702 succeeded on Vercel. The following authenticated staging checks passed on Preview 55478ae:
  - The administrator authenticated with the existing staff account and authenticator, opened the submitted project, and saw the original 64 × 48 photo loaded in the private review UI.
  - Returning without a reason was blocked. Returning with a reason removed the project from the queue; the owner saw the exact reason and Draft state. The public profile still omitted the item.
  - The owner edited the description to identify it explicitly as a staging-only test listing and re-submitted it. The review queue displayed the corrected text and existing photo.
  - Approving with the photo selected showed the success status and emptied the queue. The public profile displayed the project in Portfolio, and its linked detail showed the corrected description. Both public surfaces loaded the same actual 64 × 48 image. The owner profile also reflected the published project.
  - This was a staging browser acceptance test using the existing synthetic fixture. Role denial, audit attribution and stale-submission checks were covered by local PostgreSQL tests. No production data was changed.

### Admin Entities — implemented, browser acceptance pending

- Replaced the Entities list/detail placeholders with database-backed records for active reviewers and administrators, search by name, phone, city or entity ID, bounded pagination, masked ownership/contact evidence, categories, active city coverage, read-only Rank total and positions, and audit history. Finance has no standalone entity access; payment-context evidence belongs to the upcoming Payments slice.
- Added migration 0015 for append-only private entity review activity with actor, reason, transition and timestamp. Notes remain internal; requested changes appear on the owner's private My Profile. Suspension changes only entity moderation to RESTRICTED; restoration is limited to previously suspended published entities. Neither action edits Rank, payment, city slot or portfolio records. Transactions recheck current staff permission and reject stale entity versions.
- Added database integration coverage for search, pending/finance denial, required reason, private note isolation, owner-scoped requests, stale decisions, public visibility, unchanged Rank/ledger/slots/payments, restore and append-only history.
- Local Next.js route type generation, TypeScript, targeted ESLint, 19 non-database unit tests, production build and client-bundle scan passed. Nine database-gated tests were skipped in the normal unit run. Disposable PostgreSQL fresh verification failed before migration execution: `initdb: could not create shared memory segment: Operation not permitted`. Fresh/upgrade DB acceptance and staging deployment/browser checks are outstanding. No migration was applied to staging or production and no public fixture was altered.

- On 11 December 2026, applied the exact additive migration 0015 in the Supabase SQL editor for realrank-staging after confirming dependencies and the synthetic Test Realty fixture. Verified RLS is enabled, the append-only audit trigger is enabled, and anon/authenticated/service_role have no SELECT/INSERT/UPDATE/DELETE privilege.
- A rollback-only PostgreSQL transaction on Test Realty verified that suspension removes public city ranks and portfolio visibility, audit updates are rejected, restoration restores rank visibility, and the Rank total plus contribution, city slot and payment counts stay unchanged. Independent post-rollback query confirmed PUBLISHED/APPROVED, ₹2,010 credit, four ranked cities and zero entity review audit rows. This validates SQL invariants, not the complete application integration suite.
- Deployment remains blocked: Git staging failed with Operation not permitted creating .git/index.lock. The local changes are intact. No production migration or fixture change occurred; do not reapply migration 0015 on staging. Application browser acceptance and the disposable PostgreSQL fresh/upgrade suites are still pending.

- Resumed from the original local Codex thread on 11 December. Fresh database verification passed with all 10 database integration tests, including the new entity review test. Upgrade schema verification, TypeScript, targeted ESLint, 19 non-database tests, production build and client-bundle scan also passed. The earlier execution restrictions were specific to the Work thread.

- Committed the recovered entity management work as c69e6cd and pushed the existing branch. Vercel reported successful Preview deployment. The next thread should begin with authenticated staging browser acceptance and then move to Payments.

- On 12 December 2026, authenticated staging browser acceptance passed on Preview c69e6cd: exact-ID search, details, audited internal note and owner change request, suspension (public profile returned not found and all four ranks disappeared), restoration (public profile and published portfolio returned), and unchanged ₹2,010 Rank total and four #1 positions. The signed-in owner saw only the change request, not the internal note. Only the synthetic Test Realty fixture was changed; it was restored to PUBLISHED/APPROVED. Four staging QA audit entries remain intentionally.

### Admin Payments — staging acceptance passed

- Replaced Payments placeholders with Finance/Administrator-only searchable and paginated records, captured versus quoted amounts, gateway and checkout references, allocation evidence, net Rank credit, paid slot evidence and the latest matching webhook events (without exposing raw payloads).
- Added migration 0016 for private append-only payment review decisions, including reconciliation, escalation and refund review requests. Server transactions recheck active finance/admin permissions, lock the payment, reject stale payment/audit versions and duplicate refund requests. Refund review is an internal request only; no payment, gateway, allocation or Rank mutations. Provider-confirmed refund/reversal execution remains a launch-hardening dependency and must follow approved policy.
- Added a PostgreSQL integration test for search, permission denial, mandatory evidence, concurrent decisions, refund request deduplication, immutable history and unchanged financial evidence; included it in the database verification script.
- Type generation, TypeScript, targeted ESLint, 19 non-database tests, production build and client-bundle scan passed. Ten database-gated tests were skipped in the ordinary test run. The fresh database suite failed before executing migrations because this thread cannot create PostgreSQL shared memory (`shmget: Operation not permitted`); upgrade and staging verification remain outstanding. Migration 0016 has not been applied and the changes have not been deployed. Existing staging data remains unchanged apart from the documented Entities QA audit.

- Resumed in the same thread at 02:16 IST on 12 December. Local PostgreSQL is still blocked by the shared-memory restriction. Used the authenticated Supabase SQL Editor for the realrank-staging project as an independent check: migration 0015 and the audit trigger exist, migration 0016 was absent, and the Test Realty fixture has three payment records. Executed migration 0016's DDL and a reconciliation audit insert inside a rollback-only transaction. Confirmed denial of direct API-role privileges, audit update rejection, and unchanged payment/refund status and entity Rank credit. PostgreSQL returned rollback_confirmed=true; migration 0016 remains unapplied. Full application database integration and deployment remain pending.

- Resumed in the local Codex thread on 12 December. Fresh database verification passed with all 11 database integration tests, including payment review concurrency, duplicate refund-review prevention and unchanged financial evidence. Upgrade verification, typecheck, targeted lint, 19 non-database tests, production build and bundle security passed. Applied migration 0016 on realrank-staging after the successful tests. Independently verified row-level security, active append-only trigger, denied API-role privileges and an empty audit table.

- Vercel confirmed the Payments Preview deployment from fcb52c5. Existing administrator credentials reached the authenticator challenge; authenticated browser reconciliation remains pending. No gateway refund was initiated.

### Admin Cities and Team lifecycle

- Added searchable, paginated city catalogue list/detail screens with official source references, aliases, catalogue and publication states, ranked count, audited Available/Needs review/Blocked decisions and immutable reasons. Catalogue review preserves live publication and existing ranking/financial history. New listing and city-selection paths honor catalogue eligibility; public indexes remain visible, with new claim controls hidden when a city is not accepting listings. A non-live city with an opening checkout awaiting completion cannot be blocked by this action.
- Added the administrator-only Team list, status filter, staff detail and audit history. Pending access approval, rejection, information requests, role changes, disable, reactivate and require fresh sign-in are audited. No self-management; another active administrator must act. Old app sessions are rejected after access changes by comparing the provider-validated token issuance time to the staff session cutoff. A pending applicant receives the latest information request on their next authenticated sign-in. Actual lost-authenticator factor recovery remains a provider-operated, separately reviewed workflow.
- Applied 0017 and 0018 only to staging after fresh and upgrade local tests; verified row-level security, append-only triggers and denied API privileges for payment, city and staff audit tables. No staff accounts or live city statuses were changed by these migrations.

### Launch hardening started

- Added opt-in live Razorpay checkout and production indexing controls. Test environments cannot start live checkout; a Vercel Preview cannot enable live checkout or indexing. Added robots.txt, metadata base and public profile/project canonical URLs. City and project indexing remain held pending eligibility criteria. Legal placeholders are still launch blockers.
- Updated stale Playwright selectors to match the current discovery and admin routes; verified no logged-out staff route exposes data and unsigned webhooks reject requests even without local DB configuration. The desktop and mobile Chromium regression suite passed all 26 scenarios. Latest validation also passed 20 normal unit tests, all 13 database integration tests, fresh and upgrade migrations, concurrency and schema smoke checks, TypeScript, targeted ESLint, production build and client bundle scan.
- The next live acceptance step requires staff MFA. No production deployments, payments, or account role changes were performed.

- Vercel reported successful staging Preview deployment of fd3a9ef, including Cities, Team lifecycle and launch gates. The remaining authenticated browser acceptance is pending staff MFA.

- Staging robots.txt returned Disallow: /, Test Realty public profile and portfolio image still loaded, and noindex/nofollow was present. Browser verification found a localhost canonical URL because APP_URL was unset in Preview; fixed metadata origin fallback to the Vercel branch URL, with production APP_URL taking priority. Added unit coverage; 21 unit tests, typecheck, production build and bundle scan passed.

- Confirmed 98565f2 deployed successfully and the Test Realty public canonical URL uses the staging branch domain, with noindex/nofollow retained.

### Milestone 5 — final staging acceptance (12 December 2026)

- Payments: an actual Test Mode ₹10 city-slot capture was found by exact gateway order reference. Capture and authorization signatures and processing were verified; allocation showed ₹0 Rank credit and paid slot 4. Reconciliation and escalation recorded two immutable staff audit entries. Refund state remained NONE. No gateway refund was initiated.
- Cities: Ujjain was located by search and moved AVAILABLE → REVIEW → BLOCKED → AVAILABLE via the authenticated admin UI. The public index remained live with two ranked entities, including Test Realty at #1 and ₹2,010 Rank. New-listing actions were hidden during review/block and returned after restoration. Three audit entries persisted.
- Team: status filter and self-management protection passed. Created a synthetic pending row at example.invalid with a random UUID verified to have no Auth user, then used the Team UI to request information, approve Finance, change to Reviewer, require a fresh sign-in, disable, reactivate and disable again. Seven audit entries persisted; the fixture remains DISABLED. No actual user account was granted access or modified. Real provider MFA recovery/session revocation was covered by local tests and remains a production procedure.
- Independently verified staging DB: Rank 201000 paise, four active cities, two payment review entries, Ujjain AVAILABLE/LIVE and three city audit entries, synthetic staff DISABLED and seven team entries.
- Found and corrected stale city/role selector defaults after staff decisions. React keys now refresh those select controls when the underlying record version changes.

### Milestone 6 — financial evidence and SEO

- Added provider-event processing for signed Razorpay refund.processed and payment.dispute.lost. Exact full single Rank allocation reversal inserts one negative ledger entry and updates payment state atomically, revokes active onboarding sessions, and handles duplicate refund/chargeback notifications and late captures without double-crediting. Uncaptured auto-refunds do not touch Rank. Partial, overlapping, city-slot or mixed allocation reversals are flagged for finance review instead of silently ignored. No gateway refund-creation API is called. Provider event reference: https://razorpay.com/docs/webhooks/refunds/ and https://razorpay.com/docs/webhooks/disputes/.
- Local fresh database suite passed 14 integration tests, including full refund, duplicate reversal, late capture, full chargeback and partial evidence review. Upgrade/concurrency/schema checks passed. No real refund was sent; provider Test Mode webhook subscription and genuine delivery remain pending.
- Added gated sitemap and Organization JSON-LD from visible profile data. Preview robots blocks crawling and sitemap is empty. Production profile eligibility requires publication/approval, verified contact and nonblank description; city/category and project pages remain noindex until a supply/content threshold is approved. The initial sitemap bounds profile URLs to 45,000; split sitemap files before exceeding that limit. Legal placeholders remain noindex.
- Replaced How it works and Ranking Policy placeholders with approved product mechanics and drafted the Refund Policy preview from existing decisions. Legal Terms and Privacy remain pending merchant/legal identity, jurisdiction, contact, retention and final policy review.
- Desktop/mobile Chromium regression now passed all 28 scenarios, including the launch documentation and empty staging sitemap.
- Remaining production gates: business/legal details and reviewed Terms/Privacy/Refund policy; exact financial rules noted above; live Razorpay/MSG91/R2/PostHog configuration, approved paid-city fee, production DB backup and restore rehearsal, monitoring and alerting, role/factor recovery, production city/category/project indexing thresholds, final wireframe parity and accessibility/performance audit, production rollback drill and explicit go-live approval.

- Verified b567155 successful on Vercel and opened the updated How it works, Ranking Policy, empty sitemap and the existing authenticated payment detail without loss of audit evidence.
- Added baseline HTTP protection against framing and MIME sniffing, strict-origin cross-origin referrer handling, and coverage in the browser smoke tests. Kept the generated Modernize runtime hook outside application lint/format checks; project-wide formatting and lint now pass. The release validation command now explicitly runs database integration tests in addition to fresh/upgrade schema checks.
- Profile wireframe review found two missing locked elements: the compact city-position/Rank strip and editable social links. Added the shared strip to public and owner profiles, retaining owner top-up controls below Portfolio. Restored existing social-link rows and owner-only add/edit/remove with HTTPS validation, maximum five links enforced under entity lock, and public/owner read and mutation authorization. No database schema change required.
- Full release validation passed: 23 regular unit tests, 16 database integration-suite tests (including linked public/owner ranks, existing social link compatibility, add/edit/remove, unsafe URL and ownership denial), typecheck, repository-wide lint/format, fresh/upgrade PostgreSQL, concurrency, build and client bundle scan. Browser suite with baseline headers and profile changes passed 28 scenarios.

- Vercel deployment 05b9849 passed authenticated profile acceptance: the shared city strip showed the same four city positions and ₹2,010 Rank on both views. Added a synthetic social link, verified public visibility, edited its platform and display label, then removed it and confirmed it disappeared publicly. Both owner and public layouts were measured at 320, 375, 768 and 1440px with no horizontal overflow. The temporary link was removed.
- Added a disposable PostgreSQL backup/restore rehearsal to the release pipeline. Local custom-format backup, restore into a separate database and restored-data smoke/concurrency checks passed; no real staging or production data was backed up or overwritten.
- Added automated WCAG 2 A/AA and 2.1 A/AA accessibility checks for six public/sign-in routes at mobile and desktop widths. Fixed two Claim action accessible-name patterns. All 40 Chromium scenarios passed locally, including 12 accessibility checks. Authenticated accessibility and manual keyboard/screen-reader checks are still required; this is not a conformance certification.

### Remaining launch sign-off

- [ ] Business: confirm partial/mixed payment reversal allocation, refunded city-slot access, zero-Rank public visibility, and production paid-city fee.
- [ ] Legal: business identity and support/privacy contacts, applicable jurisdiction, retention/deletion policy, reviewed Terms, Privacy and Refund policy before enabling public launch.
- [ ] Providers: subscribe to and verify genuine Razorpay Test Mode refund/dispute delivery, then separately configure and verify production Razorpay, MSG91 (both WhatsApp and SMS), R2 and PostHog. Do not enable live checkout without approval.
- [ ] Operations: production backup retention and recovery drill, monitoring/alerts, deployment rollback rehearsal and staff MFA recovery process.
- [ ] Quality: final user design acceptance, manual keyboard/screen-reader and real-device/performance review. Define city/category/project index thresholds; split sitemaps if the initial profile limit approaches.
- [ ] Release: explicit production launch approval. Search indexing and live checkout remain disabled.

- The expanded release validation passed again with the backup check included: 23 regular unit tests, 16 database-suite tests, fresh/upgrade/restore schema and concurrency checks, typecheck, complete lint/format, production build and client bundle scan. The production-dependency audit reported no known vulnerabilities at execution time. This is not a security certification.
- Added the [release and incident runbook](docs/release-operations.md), including rollback/reconciliation, monitoring signals, staff MFA recovery and hosted backup verification. Updated the database README with migration order through 0018 and the restore test command.

- Vercel reported successful Preview deployment of d992df1. Reloaded the Ujjain public index and verified the corrected Claim accessible names, noindex, and unchanged ₹2,010 Rank. Opened Test Realty and confirmed the approved QA portfolio item, its loaded image and the retained Rank total.

- Closed the locked Help-header parity gap using one shared Radix dropdown with Realrank CSS Modules/tokens across public profile, owner and transaction shells. The home header remains unchanged. The menu routes to Get help, Report an issue and Ranking policy, preserves owner context and preselects listing reports from public profiles. Keyboard entry, arrow navigation, Escape restoration, route selection and open-menu accessibility were exercised in both Chromium viewport projects. The full 42-case run passed and the expanded 14-case accessibility suite passed (including both new open-menu checks).

- The consolidated browser run passed all 44 scenarios (14 automated accessibility checks). Full release validation and the production dependency audit also passed with the shared Help menu. Vercel successfully deployed 0c9fd37. On staging, the public profile Report an issue reached the combined support form with Listing or profile selected; the authenticated owner Get help kept owner context and bottom navigation. No support ticket was submitted for this check.

### Milestone 6 — UI/UX parity audit (12 December 2026)

- Compared all approved wireframe families and mapped routes in [UI/UX parity audit](docs/ui-ux-audit.md). The archived original index is not a second design target. The comparison used local side-by-side screenshots at 375/1440 CSS pixels.
- Refined discovery mobile Login, transaction and owner verification steps, payment status and order copy feedback, profile/category chips and sheet dialogs, inline Rank/city controls, real Account navigation and owner session revocation. Restored shared legal/support links and calm error/not-found states. Preserved checkout-bound verification and SMS-only baseline.
- Project detail now reads existing approved project facts, configurations, amenities and registration data, shows a responsive image-led gallery, related items and share/report actions. No migration; private content still excluded by publication/moderation query gates. Insights now matches segmented date controls and a keyboard/pointer-explorable trend, with honest per-project reporting and empty/unavailable states.
- Admin access is a centered card; the protected workspace uses consistent active navigation and readable list/detail sections, with existing role and audit checks unchanged. Support topics and issue form are aligned to the approved layout.
- Disposable seeded production-build run passed all 96 public/transaction/owner route-state and width combinations at 320, 375, 768 and 1440 CSS pixels, plus 12 opened profile/project/account dialog checks. Actual authorized payment sessions were synthetic local fixtures; no real SMS or gateway payment was sent. Release validation passed with 23 unit tests and 18 database-suite tests. Further staging and authenticated checks are recorded in the next update.

- Local protected admin fixture: 12 list/detail routes × four widths (48 combinations) passed no-overflow and access checks, including the payment detail retested with a valid generated UUID. Twenty-four desktop/mobile automated admin accessibility scans passed; 16 additional public/owner/profile/editor/Insights/admin-access scans passed. This fixture used an isolated provider-shaped test identity and does not replace real provider MFA.
- Vercel successfully deployed the audit release e36021f and follow-up e2c53a9. On the real staging owner session, Account opened, Test Realty remained ₹2,010 with four #1 cities, the approved project detail loaded its R2 photo, and Insights displayed genuine Profile views = 1 with a working 7-day chart and Custom date fields. Owner, project, Insights and staff access were measured at 320, 375, 768 and 1440 without overflow. After the user renewed MFA, all six actual staff lists rendered with active navigation, with mobile and desktop checks; Team and Support detail were opened. The long Team detail exceeded the 320px gutter; e2c53a9 fixed it and the same real record was reloaded and verified at exactly 320px with no overflow. A longer follow-up browser batch timed out, so not every real staging detail was remeasured after that correction. All detail routes were covered by the separate local matrix.
- Replaced the release browser check with `pnpm test:e2e:seeded`, which runs the production build against a disposable migrated database with synthetic provider settings, avoiding development hot-reload flakiness and real service calls. CI now uses it. Final run: 54 passed, including owner account sign-out revocation and responsive dialogs; format, lint, typecheck, production build and bundle scan passed. No real payments, OTP sends, production changes or staff decisions were made for the audit. No new migration is required.
- Next: final user visual acceptance on staging, performance/Lighthouse and real-device/manual accessibility, then remaining financial/legal/production launch approvals. The audit's intentional provider and product differences are documented; no fake mock controls were introduced.

### 12 December 2026 — Homepage correction after visual acceptance feedback

- Superseded the earlier multi-city root chooser decision. `/` now opens the full Indore discovery page for a new visitor, or temporarily redirects to the last visited live city saved in a first-party cookie. Unavailable preferences fall back to Indore (or the first live city if Indore is unavailable). Explicit city URLs still work; `/indore` canonical remains `/`. The city header now provides switching and Add a city with a searchable catalogue.
- Recompared the public discovery route directly to the locked terracotta HTML at 320, 375, 768 and 1440 CSS pixels. Restored the hero type scale/weight and natural wrapping, compact inline listing form with claim arrow, detached terms line, sticky category controls with independent More panel, rank grouping and 50-entry page navigation, card hierarchy and footer. Retained mobile access to Login and truthful confirmed-payment copy.
- Full seeded production-browser regression: 58/58 passed (including default/remembered/stale city navigation, city search selection, responsive More filters and 320px gutters). No schema migration or provider mutation required.
- Release validation passed (24 standalone unit tests, 18 database integration tests, fresh/upgrade/restore checks, lint/format, typecheck, build and secret-marker scan). Vercel Preview deployment `b39143b` succeeded. On staging, verified the root renders the Indore hero, the live-city selector lists Bhopal/Indore/Jaipur/Ujjain and Add a city, switching to Bhopal then using the logo keeps Bhopal, and switching back to Indore returns to `/`. Measured the real deployed page at 320/375/768/1440px: document width equals viewport width at each breakpoint; desktop heading is 64px/520 as specified in the mock. No payment or account changes were made; final design acceptance remains with the user.

### 14 December 2026 — Standalone pre-launch presentation

- Added `/coming-soon` as an independent, static, noindex presentation page using Realrank's existing logo and design tokens. The normal discovery homepage, city preference and application flows are unchanged. No signup form, launch date, analytics or database dependency was introduced.
- Created a portfolio-ready work-in-progress graphic (1536 × 1024 PNG) at `docs/brand/portfolio/realrank-work-in-progress.png`. The device presentation is based on the current development UI; it is a project promotional asset, not evidence of public launch.
- Validation: static production build, typecheck, lint, formatting, 24 standalone unit tests and all 60 seeded browser regression cases passed. The dedicated teaser test checks 320/375/768/1440px layout, no staging navigation and noindex metadata, plus automated WCAG accessibility scanning.
- Vercel Preview deployment `c7afb16` succeeded. Opened and visually checked the standalone landing page at `/coming-soon`; the preview renders the approved brand and planned copy. The production domain was not changed.

### 14 December 2026 — Prepare public coming-soon hosting

- Added `scripts/export-coming-soon.mjs` to export the approved pre-rendered teaser as isolated HTML, styles and brand SVG assets. Run `pnpm build && node scripts/export-coming-soon.mjs`; deploy only `out/coming-soon-static/` (or its ZIP), never the full application or environment files. The export is noindex until public launch and has no scripts, services, sessions, or database dependencies. Verified exact copy, styles, logo and no overflow at 320/375/768/1440px.
- The current Vercel account is Hobby (non-commercial use only). Public business teaser hosting is pending account access/provider selection; recommend Netlify Free with external Spaceship DNS, or Vercel Pro if already approved. Retain existing staging CNAME and all unrelated DNS records; do not transfer nameservers. No production DNS changes made yet.

- Public teaser deployment completed on the Netlify Free project `realrank-coming-soon` with exactly four static files and no environment variables. In Spaceship Advanced DNS, added `@ A 75.2.60.5` and `www CNAME realrank-coming-soon.netlify.app` (both 30-minute TTL). Original staging CNAME `b05737c82c9e1b0c.vercel-dns-017.com.` and both Spaceship nameservers remain unchanged. Netlify primary domain is `realrank.in`, with `www` redirected to it.
- Verified `https://realrank.in/` and `https://www.realrank.in/` return the teaser with valid TLS; www resolves to the apex. Styles and logo return 200; `/manage` and `/api/health` return 404 on the public host. Staging remains routed to Vercel and retains its deployment protection. Netlify confirms Let's Encrypt certificate active/automatic renewal and Force HTTPS enabled (direct HTTP probe timed out in the local network). The free-host badge is present; no paid plan was activated. The public teaser retains noindex pending the product launch. When the full product is approved for launch, repoint only apex and www to the production host; keep staging separate.

### 14 December 2026 — WhatsApp-first OTP is a required launch gate

- Implemented a shared, explicit WhatsApp-primary and SMS-secondary delivery choice on returning-owner sign-in and captured-payment onboarding. After a send, the active channel, masked phone, resend and reciprocal fallback are shown. Switching is server-validated, obeys the existing rate/cooldown limits, and a successful switch replaces the earlier browser challenge; failed sends do not silently discard it.
- MSG91's initial-send API uses the widget's configured primary channel, so the adapter selects separate SMS-primary and WhatsApp-primary widget IDs. Existing SMS configuration and bare stored SMS request IDs remain compatible; no migration. Both channels share the existing provider-verified phone proof, browser-bound sessions, and ownership checks. Until a real WhatsApp widget is configured, staging deliberately displays only the working SMS action.
- Release validation passed: 26 standalone unit tests, 18 database integration tests, fresh/upgrade/backup schema checks, build and client boundary scan; the 64-case seeded browser regression also passed, including both channel-selection screens and fallback/reload states. Provider calls in these tests were mocked or avoided; real WhatsApp delivery is not yet verified.
- Provider setup remains blocked on MSG91 session renewal and Meta authentication eligibility. See [MSG91 OTP runbook](docs/msg91-otp-troubleshooting.md) for widget configuration and launch acceptance. Do not treat WhatsApp as deferred or advertise a dummy delivery channel.
- Vercel Preview deployment `949330e` succeeded; an existing authenticated owner session still routes correctly to My Profile after visiting `/access`. No OTP was sent on hosted staging in this release check.
- Began the next independent launch-quality slice while awaiting WhatsApp configuration. Lighthouse 13.8.0 simulated mobile lab runs on local production build with disposable seeded DB: homepage, access, public profile, project detail and Help each scored 100 performance/accessibility/best practices. LCP respectively 0.8/0.9/0.6/1.6/1.0 seconds; CLS 0 for all. These are local synthetic measurements (not real-network/device or field performance or accessibility certification).
- MSG91 dashboard became accessible. It offers a separate free OTP widget (₹0/month; usage-billed per dial plan). A subscription confirmation is required before activating it; no wallet recharge or paid setting has been applied. The existing SMS widget is untouched.

### 14 December 2026 — MSG91 WhatsApp widget activation

- User approved a separate ₹0/month MSG91 OTP widget with the ₹0 spending limit unchanged. Created `RealrankStagingWhatsApp` using mobile-only WhatsApp as primary and sole retry channel, six-digit OTP, two resends, 60-second cooldown, 15-minute expiry and India-only allowlist. The dedicated server API widget has provider-side CAPTCHA/Invisible OTP off (API compatibility; application limits unchanged). The existing SMS widget was not edited; no wallet recharge or auto-recharge.
- MSG91 offers its default WhatsApp authentication template in this widget; selected the default and verified the saved summary. Branded sender eligibility and real delivery remain to be proven. Added `MSG91_WHATSAPP_WIDGET_ID` as a Vercel Preview secret scoped only to `codex/milestone-2-owner-profile`, using the existing server Authkey. Production remains unconfigured. This documentation commit triggers a new Preview deployment for the setting to take effect.

- Preview deployment `884e657` succeeded; both choices rendered at /access. Using the user-authorized staging owner number, a real six-digit WhatsApp OTP arrived through MSG91’s default template and verified successfully into the existing owner dashboard. No production configuration or test payment was needed. The isolated deployment test session was signed out before separately requesting one SMS code; SMS verification is pending user receipt.

### 15 December 2026 — Branded WhatsApp sender

- Inspected the newly created Realrank Meta Business portfolio: the owner has full access, but the portfolio is unverified, has no legal business details and has no WhatsApp accounts attached.
- In MSG91 WhatsApp → Number → Add Number, selected the **Connect WhatsApp Business App** (coexistence) route for the existing dedicated Business app number. The provider explicitly requires confirmation of an already Meta-verified business; stopped before making an inaccurate declaration. Meta Security Centre currently says the organisation does not need verification and exposes no standard start-verification button. Obtain the actual legal business details and confirm the supported verification route with MSG91 if it remains unavailable.
- No account was migrated, no chat history was shared, no paid service was activated, and the tested default WhatsApp OTP widget remains unchanged. Branded authentication is not yet verified.
- Founder confirmed Realrank should remain independently owned, not a product operated by Safflower Infotech Private Limited. Proposed route: genuine sole-proprietor Udyam registration, subject to any existing individual registration and applicable compliance. Use only the founder's personal proprietor PAN and genuine business details; no registration has been submitted. Udyam is potential supporting evidence for Meta, not guaranteed approval; check the offered document types and MSG91's current authentication eligibility. Keep existing staging OTP intact.

### 15 December 2026 — Resume product hardening

- Registration and branded-sender work paused by the founder; the verified default WhatsApp staging route and independent SMS fallback remain configured and unchanged.
- Improved keyboard and assistive-technology behavior without changing the approved layout: the listing form links server validation to individual field descriptions and focuses the first invalid field; city search announces result availability, returns keyboard focus after selection and uses a mobile-safe 16px input; OTP advances focus to the code input on changing step or delivery channel and clears the preceding code on channel change; profile and portfolio editors open after their contents have mounted, preserving native modal and Escape/focus-return behavior.
- Full release validation passed: 26 standalone unit tests, 18 database integration tests, migrations (fresh/upgrade), disposable backup restore, concurrency, formatting, lint/typecheck, production build and client bundle scan. The final seeded suite passed 64/64 desktop and mobile Chromium tests (including keyboard assertions at 320, 375, 768 and 1440 CSS pixels and automated accessibility scans of owner profile, add project and Account dialogs at 375 and 1440). No live service calls, new migration, or financial/identity changes in this slice.
- Next product slice: compare the remaining locked portfolio management items (published-item edit/review lifecycle, featured order and inventory-dependent filters) with the current implementation before introducing changes. Final real-device/browser acceptance and the outstanding launch sign-off remain required.

### 15 December 2026 — Published portfolio edits, featured projects and contextual filters

- Implemented the three remaining approved portfolio capabilities. One private revision can be saved and submitted without removing the last approved public project. Staff return reasons unlock changes; approval atomically applies the editable fields and selected newly uploaded photos to the stable original item. Existing approved media, canonical URL, original publication date, existing detailed facts and analytics identity are preserved. No duplicate public or owner grid card. A revision cannot be published as a standalone item, including by the older review function. Existing approved photo replacement/removal and additional project facts authoring remain separate.
- Added owner-only featured placement inside the existing editor, ordered up to three, with explicit fourth-item rejection, reorder/removal, concurrency checks and no changes to Rank or project freshness. Unfeatured public cards use normal publication order. A quiet contextual Edit action and one status line preserve the mock's image-led layout.
- Added the shared, fixed All / Residential / Commercial / Land & Plot filters only when at least seven approved live items exist; no new route, query filter URLs or public search pages. Private drafts do not trigger the threshold and unclassified items remain in All.
- Additive migration [0019](db/migrations/0019_portfolio_revisions.sql) and updated [portfolio operations](docs/portfolio-operations.md) include private parent checks, one open revision, restricted approval routine, migration verification and rollback guidance. Final full release validation passed (26 standalone unit tests, 20 database integration tests, fresh/upgrade/backup restore, concurrency, lint, types, build and bundle scan).
- Staging deployment is pending application and verification of migration 0019. The current working staging release remains unchanged at `5dd55e3` (Vercel success). This session has no authenticated Supabase database connection or browser control; the founder was given the exact additive migration path and requested to run it in the **realrank-staging** SQL Editor or configure a private local staging connection. Do not push the new code to the active Preview branch before verifying migration 0019, as the new queries require its column. No hosted data or production configuration was changed.
- Final seeded desktop and mobile Chromium regression passed 66/66, with real application owner draft/submit UI, public before/after URL checks, staff-equivalent return/approval through the disposable database, feature reorder, exact six-to-seven filter threshold, no horizontal overflow at 320/375/768/1440, all four filter controls fitting at 375px, and WCAG-tagged automated editor scans. Captured and visually inspected desktop and mobile test-fixture screenshots. No external photos or live provider calls were used; actual hosted staff/browser acceptance remains after the migration and deployment.

### 15 December 2026 — Portfolio release deployed on staging

- Authenticated the official Supabase CLI and verified the project name and reference before any write. Applied the exact local migration 0019 to realrank-staging only. Verified the revision column, private-only constraint, unique open revision index, approval function as security invoker, enabled RLS, and denied execute privileges for anon/authenticated/service_role. The live inventory, media, payment count and aggregate Rank were unchanged (9 portfolio rows, 7 approved public, 4 media, 19 payments, 861000 paise).
- Executed a staging rollback-only test against the Test Realty QA context, using synthetic canonical item, revision, old/new media references and feature/filter fixtures. Verified old public visibility while changes are private, duplicate open revision rejection, return unlock, approval into original public ID/slug with both media references preserved, duplicate featured slot rejection, threshold inventory excluding private revisions, and unchanged Rank. Transaction rolled back; verified no persistent synthetic rows and the same baseline counts and totals.
- Pushed app commit `e0bd163` to the existing Preview branch. Vercel deployment completed successfully ([deployment dashboard](https://vercel.com/mohitpandeyins-projects/realrank/9v9YFsxatkTRBp9ugtKScj7oetp1)). Actual hosted browser acceptance is pending authorized Vercel access; the direct health URL returns the expected Vercel authentication redirect when unauthenticated, not an application health response. Preview protection was not disabled. Local full browser regression remains 66/66 passed; no production changes or live payments were made.
