# Realrank MVP UI/UX parity audit

Reviewed 12 December 2026 against the approved files in `docs/wireframes/`. The locked terracotta index is authoritative; the original index is an archived concept, not a second UI target. Real application states must reflect actual data and permission checks. Mock-only controls, sample figures and provider-dependent actions are not simulated in the application.

## Route-by-route comparison

| Approved reference | Implemented routes/state | Findings and treatment |
| --- | --- | --- |
| `realrank-locked-terracotta.html` | `/`, `/[city]`, `/[city]/category/[categorySlug]`, city search/opening | Existing locked discovery hero, amount control, category filters and ranking cards retained. Mobile navigation previously hid login; restored it. The root city chooser intentionally remains when multiple cities are live. |
| `realrank-payment-states.html` | `/payment/status` pending, failed, confirmed, reversed, unavailable | Restored central state icon and heading, order reference with copy icon and feedback, automatic check status, warning and parallel actions. No amount echoed on the exception screen. A failed or unclear debit never triggers automatic re-payment. |
| `realrank-payment-success-otp.html` | `/onboarding`, `/onboarding/verified` | Shared payment banner and shield confirmation retained; rebuilt the phone/code visual hierarchy, single full-width action and parallel completion links. Number remains masked and bound to the paid checkout. |
| `realrank-owner-access.html` | `/access` | Separated phone entry and code verification, with inline Change, centered code input, resend and Back to index; removed duplicated help except where recovery is needed. |
| `realrank-entity-profile.html` | `/entity/[entitySlug]` | Shared owner/public identity, social row and rank strip tightened; readable social markers, quiet secondary controls, responsive portfolio grid and meaningful empty state. Browse index restored on desktop. |
| `realrank-owner-dashboard.html` | `/manage` plus profile, social, portfolio, cities, position and account controls | Matched section headings and spacing; category options use compact selectable chips with the existing max-three restriction, editors open as mobile sheets, city rows are visible individually, and Rank headline/amount controls share a row when space permits. Bottom navigation preserves the selected listing, and Account now opens a usable panel with protected owner-number support and session-revoking sign-out. |
| `realrank-portfolio-item.html` | `/entity/[entitySlug]/portfolio/[itemSlug]` | Replaced text-first detail with media-led layout, cover/photo selection, entity identity and contact, real project facts, configurations, amenities, registration, location, related items, share and reporting. Only approved database-backed information is shown. Missing photos have a truthful placeholder; no fake map or brochure. |
| `realrank-portfolio-insights.html` | `/manage/insights` and project/date states | Restored segmented dates, custom range, compact metric selection, interactive area trend with keyboard control/table alternative and individual project entry points. Empty/unavailable states remain honest. |
| `realrank-help-support.html` | `/help` public and authenticated | Aligned back link, pill shortcuts, quiet accordion topics with separate city/category guidance, conditional issue form, full-width submit. Owner navigation remains available after authenticated entry. |
| `realrank-admin-access.html` | `/admin/access` sign-in/request/MFA | Replaced generic foundation shell with focused, centered access card and segmented login/request controls. Real Supabase email/password approval/MFA flow retained. |
| `realrank-admin-moderation.html` | `/admin`, entities, payments, cities, support, team and detail routes | Unified constrained workspace, navigation with active states and responsive record rows; retained role-specific actions, audit evidence, direct detail routes and pagination. |
| `realrank-system-states.html` | 404, error, empty portfolio, Insights, discovery, transaction recovery, dialogs/uploads | Added shared calm error/retry and unavailable page; maintained true non-streamed 404. Existing action loading/disabled, field validation, retry guidance, image and empty states are retained. |
| No standalone approved mock | `/how-it-works`, `/ranking-policy`, `/refund-policy`, `/privacy`, `/terms` | Reviewed shared typography, spacing, legal footer and mobile reflow. Terms/privacy content remains a production launch prerequisite. |

## Intentional differences / outstanding non-visual dependencies

- SMS is the verified onboarding/sign-in baseline; WhatsApp OTP needs the approved provider/Meta capability. Paid onboarding cannot freely substitute an unverified number for the checkout-bound ownership identity. The Account recovery link is the safe path for number changes.
- OTP accepts the provider-supported four or six digits in one autofill-compatible field. The mock's six separate inputs would add friction.
- Failed checkout returns to the index/help rather than pretending to reuse an expired or potentially debited order. Financial recovery rules and real refund/dispute testing are separately tracked.
- Project extra fields render existing published structured data, not mock values. Uploading a business logo, private brochure publishing, richer project authoring, map integration, and editing already-published projects require separate media/moderation workflows; no inert or misleading controls were added. Location is text until a real map is approved.
- Insights currently uses an honest per-project contact rate because aggregate clicks also include profile-level actions. The project list links to individual views rather than inventing a per-project scoreboard. Provider data unavailable/empty remains distinct.
- Staff review and access are separated by permissions and real provider enrollment rather than reproducing the mock's merged demonstration queue or simulated reset flow.
- No follow/bell feature or fake verification badges added. Realrank's paid-ranking disclosure remains visible.
- The exact mock font sizes were not copied where they would reduce legibility; application controls retain 44px minimum targets and the existing design tokens.

## Validation method

The first comparison used screenshots of 11 reference/implementation pairs at 375 and 1440 CSS pixels, with a locally migrated disposable database populated by the repository's synthetic fixture. Follow-up verification expanded the matrix to mobile 320/375, tablet 768 and desktop 1440, including active and missing transaction sessions, owner forms and policies. The browser regression suite and database checks are release gates. Staging uses the existing verified owner-profile Preview; real provider transactions are not generated in this visual audit. Record staging acceptance and any remaining protected-session blocker in `progress.md`.

## Final verification (12 December 2026)

- Local production build, disposable seeded database: 96 public/transaction/owner route-and-viewport checks, 12 opened dialog checks, and 48 protected admin list/detail viewport checks (using an isolated provider-shaped fixture). Every measured viewport fit the page after the identified corrections. Twenty-four admin and sixteen additional public/owner automated accessibility scans passed. The official browser suite passed all 54 cases using the repeatable seeded command. These checks are not a WCAG conformance certification.
- Staging e36021f / e2c53a9: real owner Account, Rank/cities, published R2 project photo, PostHog chart/date controls and renewed staff MFA accepted. All staff list screens opened; Team and Support detail opened. A real Team record exposed a 320px min-content issue; the same record passed after the follow-up deployment. A longer post-fix staging detail batch timed out; the complete local admin matrix had already passed. No operational records were changed.
- Run after a successful build: `pnpm test:e2e:seeded`. The script migrates a disposable local PostgreSQL database, loads synthetic fixtures, starts the production build on a separate port, disables real provider credentials, runs both Chromium projects and cleans up the database. CI uses this as the release browser gate.
- Remaining review: final product-owner visual acceptance, real devices, manual keyboard/screen-reader and performance. See the intentional non-visual dependencies above and the main launch checklist.
