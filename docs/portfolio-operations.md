# Portfolio upload and review

Apply migrations `0009_portfolio_review.sql` and `0014_staff_portfolio_review.sql` before deploying the staff review queue. Existing approved items keep their publication state and URLs.

## Photo storage

Configure `R2_ACCOUNT_ID`, `R2_PORTFOLIO_BUCKET`, `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY` in the server environment. Use a private bucket and a read/write token scoped to that bucket. In R2, allow PUT with the Content-Type header from the intended app origins and add a lifecycle rule to expire the `pending/` prefix after one day. The server issues a two-minute URL. It checks image size and format, then saves a resized WebP without source metadata. A photo becomes publicly accessible only after approval of the photo, project and entity. Reconcile unattached `portfolio/` objects against `portfolio_item_media` when performing storage maintenance. Legacy fixture keys continue to use placeholders.

## Review

Owners can add photos in the project editor before saving a draft, then submit the draft for review. An active primary city is required. A submitted draft is locked until a reviewer returns or approves it.

Reviewers and administrators can open **Review queue** in the staff console, inspect submitted photos, and either return a project with a reason or approve it with the selected photos. A returned project stays private, and the owner sees the reason in My Profile. Each decision records the staff actor. A saved review form can only act on the submission it originally loaded.

For operational recovery, a restricted database operator can use the existing manual procedure below. The SQL fallback records the database role.

```sql
SELECT id, title, submitted_for_review_at
FROM portfolio_items
WHERE publication_status = 'DRAFT' AND moderation_status = 'PENDING'
  AND submitted_for_review_at IS NOT NULL
ORDER BY submitted_for_review_at;

-- Use a real item UUID and the reviewed photo IDs. An empty array publishes without photos.
SELECT rr_review_portfolio_item(:'item_id'::uuid, 'APPROVE', :'reason', :'photo_ids'::uuid[]);

SELECT rr_review_portfolio_item(:'item_id'::uuid, 'RETURN', :'reason', ARRAY[]::uuid[]);
```

The function runs with the operator’s database permissions and revokes default execution from PUBLIC. Keep execution limited to the trusted operator role. The application’s owner flow cannot approve content.

## Published project edits (migration 0019)

Apply `0019_portfolio_revisions.sql` to the intended database after checking the fresh and upgrade suites, before deploying the new code. The migration is additive and does not update existing project, payment or Rank data.

- Saving changes to an eligible published project creates one private draft revision linked to the original. My Profile continues to show one project card, with a quiet edit action and a draft/in-review state. The owner can edit the normal project fields, add new photos within the existing ten-slot limit, and submit. Existing approved media stay public and are not copied. Image removal/replacement and additional project facts editing are not introduced by this change.
- Staff see an update in the same review queue and a link to the current published project. Return preserves the original, records the staff reason and unlocks the revision. Approval atomically copies the editable fields and selected new media to the original public item. Its id, slug, existing approved media, original publication time, feature position, existing detailed project facts and analytics references remain intact. The revision becomes archived, and its identifier continues to be private. No payment or Rank changes are made.
- The database enforces one open revision per original, a same-entity parent and permanent private-only visibility for revision records. Staff decisions still reject stale submission timestamps and are attributed by the existing audit trigger. The original must still be eligible to publish when approval occurs.
- Featuring is an independent owner-only preference on published projects. At most three can occupy the leading slots. Moving one shifts the others, removing one compacts the sequence, and a fourth is rejected rather than silently displacing another. The operation is serialized on the entity, uses the existing unique index, and never modifies Rank or project freshness timestamps. Ordinary public cards follow publication order.
- The shared public and owner grids expose fixed All, Residential, Commercial and Land & Plot filters only at seven or more live projects; drafts never cause the filter threshold to be reached. Unclassified cards are visible under All only. Filtering does not change public URLs or create search-indexable filter pages.
- Rollback note: the pre-0019 application can still render the database, but cannot approve an update revision as a new public item because the database forbids it. If rolling back, leave update revisions pending until a compatible version is restored; do not change their status manually.

After staging upgrade, verify the new column, private constraint, unique index and restricted approval function before deployment. For acceptance use an explicitly disposable staging record or the isolated seeded tests, not an existing customer project.

Staging verification query (read-only, after running 0019 once):

```sql
SELECT
  EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'portfolio_items'
      AND column_name = 'revision_of_id') AS revision_column,
  EXISTS (SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.portfolio_items'::regclass
      AND conname = 'portfolio_revision_private') AS private_revision_constraint,
  to_regclass('public.portfolio_one_open_revision') IS NOT NULL AS one_open_revision_index,
  to_regprocedure('public.rr_approve_portfolio_revision(uuid,text,uuid[])') IS NOT NULL AS approval_function;
```

All four values must be true. Before activating the new staging build, also confirm no anon, authenticated or service_role API role has execution privileges on the approval function.

## Project photo editing (migration 0020)

Apply `0020_project_photo_plan.sql` before deploying this revision. Existing projects and older draft revisions keep their galleries. The editor previews photos before saving, sends new files directly to private R2 on save, and attaches the resized images and their order with the draft transaction. The first photo is the cover. Editing a published gallery creates a private plan. The public gallery keeps its approved images until staff approval, when retained images and approved new images are applied in the proposed order. A return leaves the public gallery intact.

The existing `pending/` R2 expiration covers raw uploads from cancelled or failed saves. During storage maintenance, reconcile processed objects against `portfolio_item_media`, including removed or replaced photos, and keep a grace period for in-flight saves.
