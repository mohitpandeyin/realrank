import { sql } from "drizzle-orm";
import { expect, it } from "vitest";

import { getDatabase } from "@/server/db/client";
import {
  ownerPortfolio,
  publicPortfolio,
  savePortfolioProject,
  setPortfolioFeature,
  publicPortfolioItem,
  publicProjectDetails,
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

    await db.execute(
      sql`UPDATE portfolio_items SET submitted_for_review_at = now() WHERE id = ${draft}::uuid`,
    );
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
    await db.execute(
      sql`UPDATE portfolio_items SET submitted_for_review_at = now() WHERE id = ${draft}::uuid`,
    );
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

it.skipIf(process.env.RR_TEST_PAYMENT_DB !== "1")(
  "publishes a previously submitted edit on the original project",
  async () => {
    const db = getDatabase();
    const entityId = "20000000-0000-4000-8000-000000000001";
    const ownerId = "00000000-0000-4000-8000-000000000001";
    const original = (await publicPortfolioItem("aarambh-realty", "aarambh-heights"))!;
    const facts = await publicProjectDetails(original.id);
    const revision = (
      await db.execute<{ id: string }>(sql`
      INSERT INTO portfolio_items (entity_id, revision_of_id, title, public_slug, submitted_for_review_at)
      VALUES (${entityId}::uuid, ${original.id}::uuid, 'Previous private revision', 'legacy-edit-fixture', now())
      RETURNING id
    `)
    ).rows[0];
    const photo = (
      await db.execute<{ id: string }>(sql`
      INSERT INTO portfolio_item_media (portfolio_item_id, storage_object_key, display_order,
        media_role, width_px, height_px, mime_type)
      VALUES (${revision.id}::uuid, ${"portfolio/" + revision.id + "/photo.webp"}, 1, 'COVER', 96, 64, 'image/webp')
      RETURNING id
    `)
    ).rows[0];
    const input = {
      id: revision.id,
      entityId,
      title: "Updated Aarambh Heights",
      description: "",
      locality: original.locality ?? "",
      price: Number(original.price),
      cityId: original.cityId,
      categoryId: original.categoryId,
      typeId: original.typeId,
      purpose: original.purpose,
      area: original.area,
      areaUnit: original.areaUnit ?? "SQ_FT",
      configuration: original.configuration ?? "",
      landUseIds: original.landUseIds,
    };
    await expect(
      savePortfolioProject("00000000-0000-4000-8000-000000000002", input),
    ).resolves.toMatch(/no longer/);
    expect((await publicPortfolioItem("aarambh-realty", original.slug))?.photoIds).not.toContain(
      photo.id,
    );
    await expect(savePortfolioProject(ownerId, input)).resolves.toBeNull();
    expect(await publicPortfolioItem("aarambh-realty", original.slug)).toMatchObject({
      id: original.id,
      title: input.title,
      featuredOrder: original.featuredOrder,
      photoIds: expect.arrayContaining([photo.id]),
    });
    expect(await publicProjectDetails(original.id)).toEqual(facts);
    expect((await ownerPortfolio(ownerId, entityId)).some(({ id }) => id === revision.id)).toBe(
      false,
    );
    expect(await publicPortfolioItem("aarambh-realty", "legacy-edit-fixture")).toBeUndefined();
    expect(
      await db.execute(
        sql`SELECT 1 FROM portfolio_review_decisions WHERE portfolio_item_id = ${revision.id}::uuid`,
      ),
    ).toMatchObject({ rowCount: 0 });
  },
);

it.skipIf(process.env.RR_TEST_PAYMENT_DB !== "1")(
  "features at most three approved projects, reorders safely, and never changes Rank or update timestamps",
  async () => {
    const db = getDatabase();
    const entityId = "20000000-0000-4000-8000-000000000001";
    const owner = "00000000-0000-4000-8000-000000000001";
    const [a, b, c, d] = [1, 2, 3, 4].map((n) => "40000000-0000-4000-8000-00000000000" + n);
    const previous = await db.execute(
      sql`SELECT id, last_updated_at::text FROM portfolio_items WHERE entity_id = ${entityId}::uuid ORDER BY id`,
    );
    const rankBefore = (
      await db.execute(
        sql`SELECT shared_total_ranking_credit_paise, shared_total_reached_at::text FROM entities WHERE id = ${entityId}::uuid`,
      )
    ).rows;

    await expect(setPortfolioFeature(owner, entityId, d, 1)).resolves.toMatch(/Remove a featured/);
    await expect(
      setPortfolioFeature("00000000-0000-4000-8000-000000000002", entityId, a, null),
    ).resolves.toMatch(/no longer/);
    await expect(setPortfolioFeature(owner, entityId, c, 1)).resolves.toBeNull();
    expect((await publicPortfolio(entityId)).slice(0, 3).map(({ id }) => id)).toEqual([c, a, b]);
    await expect(setPortfolioFeature(owner, entityId, a, null)).resolves.toBeNull();
    const results = await Promise.all([
      setPortfolioFeature(owner, entityId, d, 2),
      setPortfolioFeature(owner, entityId, "40000000-0000-4000-8000-000000000005", 2),
    ]);
    expect(results.filter((result) => result === null)).toHaveLength(1);
    expect(
      (await publicPortfolio(entityId))
        .filter(({ featuredOrder }) => featuredOrder)
        .map(({ featuredOrder }) => featuredOrder),
    ).toEqual([1, 2, 3]);
    expect(
      await db
        .execute(
          sql`SELECT id, last_updated_at::text FROM portfolio_items WHERE entity_id = ${entityId}::uuid ORDER BY id`,
        )
        .then((value) => value.rows),
    ).toEqual(previous.rows);
    expect(
      (
        await db.execute(
          sql`SELECT shared_total_ranking_credit_paise, shared_total_reached_at::text FROM entities WHERE id = ${entityId}::uuid`,
        )
      ).rows,
    ).toEqual(rankBefore);
  },
);

it.skipIf(process.env.RR_TEST_PAYMENT_DB !== "1")(
  "publishes and replaces galleries without a staff decision, preserving the project and the cover order",
  async () => {
    const { randomUUID } = await import("node:crypto");
    const db = getDatabase();
    const entityId = "20000000-0000-4000-8000-000000000001";
    const owner = "00000000-0000-4000-8000-000000000001";
    const cityId = (await ownerPortfolio(owner, entityId)).find(({ cityId }) => cityId)!.cityId;
    const input = {
      id: "",
      entityId,
      title: "Direct photo fixture",
      description: "",
      locality: "",
      price: null,
      cityId,
      categoryId: null,
      typeId: null,
      purpose: null,
      area: null,
      areaUnit: "SQ_FT",
      configuration: "",
      landUseIds: [],
    };
    const makePhoto = () => {
      const id = randomUUID();
      return { id, key: `portfolio/${entityId}/${id}.webp`, width: 160, height: 120 };
    };
    const [a, b, c] = Array.from({ length: 3 }, makePhoto);
    await expect(savePortfolioProject(owner, { ...input, cityId: null })).resolves.toMatch(
      /active city/,
    );
    await expect(
      savePortfolioProject(owner, input, {
        previous: [],
        order: [b.id, a.id],
        uploads: [a.id, b.id],
        prepared: [a, b],
      }),
    ).resolves.toBeNull();
    const published = (await publicPortfolio(entityId)).find(({ title }) => title === input.title)!;
    expect(published.photoIds).toEqual([b.id, a.id]);
    await expect(
      savePortfolioProject(
        owner,
        { ...input, id: published.id },
        {
          previous: [a.id, b.id],
          order: [],
          uploads: [],
          prepared: [],
        },
      ),
    ).rejects.toThrow(/another session/);
    expect((await publicPortfolioItem("aarambh-realty", published.slug))?.photoIds).toEqual([
      b.id,
      a.id,
    ]);
    await expect(
      savePortfolioProject(
        owner,
        { ...input, id: published.id, title: "Updated direct photo fixture" },
        {
          previous: [b.id, a.id],
          order: [c.id, b.id],
          uploads: [c.id],
          prepared: [c],
        },
      ),
    ).resolves.toBeNull();
    expect(await publicPortfolioItem("aarambh-realty", published.slug)).toMatchObject({
      id: published.id,
      title: "Updated direct photo fixture",
      photoIds: [c.id, b.id],
    });
    expect(
      await db.execute(sql`SELECT 1 FROM portfolio_item_media WHERE id=${a.id}::uuid`),
    ).toMatchObject({ rowCount: 0 });
    expect(
      await db.execute(
        sql`SELECT 1 FROM portfolio_review_decisions WHERE portfolio_item_id=${published.id}::uuid`,
      ),
    ).toMatchObject({ rowCount: 0 });
  },
);
