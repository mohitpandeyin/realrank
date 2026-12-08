# Realrank implementation progress

**Last updated:** 4 December 2026

**Current branch:** `codex/milestone-1-razorpay-test`

**Current milestone:** Milestone 1 — Revenue and ownership vertical slice

**Current slice:** Payment status and ownership onboarding handoff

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
- Build one complete vertical slice at a time and stop for review between slices.
- PostgreSQL remains authoritative for public ranking data and transactional state.
- Server Components remain the default; browser code is added only for real interaction.
- Use MSG91 behind an `OtpProvider` boundary rather than coupling account logic to its API.
- Use managed MSG91 SMS OTP as the dependable launch baseline.
- Treat WhatsApp OTP as an optional channel subject to Meta eligibility, with SMS fallback.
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
- Production WhatsApp authentication eligibility confirmation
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
