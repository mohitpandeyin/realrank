# Portfolio upload and review

Apply migration `0009_portfolio_review.sql` before deploying this slice. Existing approved items keep their publication state and URLs.

## Photo storage

Configure `R2_ACCOUNT_ID`, `R2_PORTFOLIO_BUCKET`, `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY` in the server environment. Use a private bucket and a read/write token scoped to that bucket. In R2, allow PUT with the Content-Type header from the intended app origins and add a lifecycle rule to expire the `pending/` prefix after one day. The server issues a two-minute URL. It checks image size and format, then saves a resized WebP without source metadata. A photo becomes publicly accessible only after approval of the photo, project and entity. Reconcile unattached `portfolio/` objects against `portfolio_item_media` when performing storage maintenance. Legacy fixture keys continue to use placeholders.

## Review

Owners save a draft, optionally attach photos, and submit the draft for review. An active primary city is required. A submitted draft is locked until a reviewer returns or approves it.

Until staff accounts and the admin review UI are wired, use a restricted database operator account to inspect submitted records and the photos in the private bucket. Approve only the photo IDs you reviewed. The decision reason is logged. Write return reasons for the owner, as they are shown in My Profile.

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
