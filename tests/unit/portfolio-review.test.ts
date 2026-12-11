import { sql } from "drizzle-orm";
import { expect, it } from "vitest";

import { getDatabase } from "@/server/db/client";
import {
  ownerPortfolio,
  publicPortfolio,
  submitPortfolioDraft,
} from "@/server/db/queries/portfolio";
import {
  decideProjectReview,
  photoForReview,
  projectForReview,
  projectsAwaitingReview,
} from "@/server/db/queries/staff-portfolio";

it.skipIf(process.env.RR_TEST_PAYMENT_DB !== "1")(
  "returns with a staff reason, rejects a stale decision, and publishes the selected photo after re-submission",
  async () => {
    const db = getDatabase();
    const staff = (
      await db.execute<{ id: string; role: string }>(sql`
      INSERT INTO staff_accounts (auth_user_id, email, role, status)
      VALUES (gen_random_uuid(), 'portfolio-reviewer@example.test', 'reviewer', 'ACTIVE'),
             (gen_random_uuid(), 'portfolio-finance@example.test', 'finance', 'ACTIVE')
      RETURNING id, role
    `)
    ).rows;
    const reviewer = staff.find(({ role }) => role === "reviewer")!.id;
    const finance = staff.find(({ role }) => role === "finance")!.id;
    const entity = (
      await db.execute<{ id: string; owner_id: string; city_id: string }>(sql`
      SELECT e.id, e.owner_account_id AS owner_id, l.city_id FROM entities e
      JOIN city_listings l ON l.entity_id = e.id
      WHERE e.id = '20000000-0000-4000-8000-000000000001'
        AND l.publication_status = 'PUBLISHED' AND l.unassigned_at IS NULL ORDER BY l.city_id LIMIT 1
    `)
    ).rows[0];
    const draft = (
      await db.execute<{ id: string }>(sql`
      INSERT INTO portfolio_items (entity_id, title, public_slug)
      VALUES (${entity.id}::uuid, 'Review test project', 'review-test-project') RETURNING id
    `)
    ).rows[0].id;
    await db.execute(sql`
      INSERT INTO portfolio_item_cities (portfolio_item_id, city_id, is_primary)
      VALUES (${draft}::uuid, ${entity.city_id}::uuid, true)
    `);
    const photo = (
      await db.execute<{ id: string; key: string }>(sql`
      INSERT INTO portfolio_item_media (portfolio_item_id, storage_object_key, display_order,
        media_role, width_px, height_px, mime_type)
      VALUES (${draft}::uuid, ${`portfolio/${draft}/test.webp`}, 1, 'COVER', 96, 64, 'image/webp')
      RETURNING id, storage_object_key AS key
    `)
    ).rows[0];

    await expect(submitPortfolioDraft(entity.owner_id, draft)).resolves.toBeNull();
    const queued = await projectForReview(reviewer, draft);
    expect(queued?.photos).toEqual([photo.id]);
    expect((await projectsAwaitingReview(reviewer)).some(({ id }) => id === draft)).toBe(true);
    await expect(projectForReview(finance, draft)).resolves.toBeNull();
    await expect(photoForReview(reviewer, photo.id)).resolves.toBe(photo.key);
    await expect(photoForReview(finance, photo.id)).resolves.toBeNull();
    await expect(
      decideProjectReview(finance, draft, queued!.submitted, "APPROVE", "Finance", [photo.id]),
    ).resolves.toBe(false);
    expect((await publicPortfolio(entity.id)).some(({ id }) => id === draft)).toBe(false);

    await expect(
      decideProjectReview(
        reviewer,
        draft,
        queued!.submitted,
        "RETURN",
        "Clarify the project details.",
        [],
      ),
    ).resolves.toBe(true);
    expect(
      (await ownerPortfolio(entity.owner_id, entity.id)).find(({ id }) => id === draft),
    ).toMatchObject({
      submitted: false,
      reviewNote: "Clarify the project details.",
    });
    await expect(photoForReview(reviewer, photo.id)).resolves.toBeNull();
    await expect(submitPortfolioDraft(entity.owner_id, draft)).resolves.toBeNull();
    await expect(
      decideProjectReview(reviewer, draft, queued!.submitted, "APPROVE", "Stale", [photo.id]),
    ).resolves.toBe(false);
    const resubmitted = await projectForReview(reviewer, draft);
    await expect(
      decideProjectReview(reviewer, draft, resubmitted!.submitted, "APPROVE", "Reviewed", [
        photo.id,
      ]),
    ).resolves.toBe(true);
    await expect(photoForReview(reviewer, photo.id)).resolves.toBeNull();
    expect((await publicPortfolio(entity.id)).find(({ id }) => id === draft)).toMatchObject({
      photoIds: [photo.id],
      status: "PUBLISHED",
      moderation: "APPROVED",
    });
    const decisions = await db.execute(sql`
      SELECT decision, staff_account_id FROM portfolio_review_decisions
      WHERE portfolio_item_id = ${draft}::uuid ORDER BY created_at, id
    `);
    expect(decisions.rows).toEqual([
      { decision: "RETURN", staff_account_id: reviewer },
      { decision: "APPROVE", staff_account_id: reviewer },
    ]);
  },
);
