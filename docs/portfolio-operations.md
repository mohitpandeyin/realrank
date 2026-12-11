# Portfolio upload and review

Apply migrations `0009_portfolio_review.sql` and `0014_staff_portfolio_review.sql` before deploying the staff review queue. Existing approved items keep their publication state and URLs.

## Photo storage

Configure `R2_ACCOUNT_ID`, `R2_PORTFOLIO_BUCKET`, `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY` in the server environment. Use a private bucket and a read/write token scoped to that bucket. In R2, allow PUT with the Content-Type header from the intended app origins and add a lifecycle rule to expire the `pending/` prefix after one day. The server issues a two-minute URL. It checks image size and format, then saves a resized WebP without source metadata. A photo becomes publicly accessible only after approval of the photo, project and entity. Reconcile unattached `portfolio/` objects against `portfolio_item_media` when performing storage maintenance. Legacy fixture keys continue to use placeholders.

## Review

Owners save a draft, optionally attach photos, and submit the draft for review. An active primary city is required. A submitted draft is locked until a reviewer returns or approves it.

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
