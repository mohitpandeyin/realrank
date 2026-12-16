import { sql } from "drizzle-orm";
import { expect, it } from "vitest";

import { getDatabase } from "@/server/db/client";
import {
  ownerPortfolio,
  publicPortfolio,
  submitPortfolioDraft,
  savePortfolioDraft,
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

it.skipIf(process.env.RR_TEST_PAYMENT_DB !== "1")(
  "keeps the canonical project and photos live while changes are edited, returned and approved",
  async () => {
    const db = getDatabase();
    const entityId = "20000000-0000-4000-8000-000000000001";
    const ownerId = "00000000-0000-4000-8000-000000000001";
    const originalId = "40000000-0000-4000-8000-000000000001";
    const staff = (
      await db.execute<{
        id: string;
      }>(sql`INSERT INTO staff_accounts (auth_user_id, email, role, status)
      VALUES (gen_random_uuid(), 'revision-reviewer@example.test', 'reviewer', 'ACTIVE') RETURNING id`)
    ).rows[0].id;
    const existingPhoto = (
      await db.execute<{ id: string }>(sql`
      INSERT INTO portfolio_item_media(portfolio_item_id, storage_object_key, display_order, media_role, width_px, height_px, mime_type, moderation_status)
      VALUES (${originalId}::uuid, ${"portfolio/" + originalId + "/approved-fixture.webp"}, 9, 'GALLERY', 96, 64, 'image/webp', 'APPROVED') RETURNING id
    `)
    ).rows[0].id;
    const original = (await publicPortfolioItem("aarambh-realty", "aarambh-heights"))!;
    const facts = await publicProjectDetails(originalId);
    const input = {
      entityId,
      id: originalId,
      title: "Updated Aarambh Heights",
      description: "New project description",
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
      savePortfolioDraft("00000000-0000-4000-8000-000000000002", input),
    ).resolves.toMatch(/no longer/);
    await expect(savePortfolioDraft(ownerId, input)).resolves.toBeNull();
    await expect(savePortfolioDraft(ownerId, input)).resolves.toMatch(/already draft/);
    const revision = (await ownerPortfolio(ownerId, entityId)).find(
      (item) => item.revisionOfId === originalId,
    )!;
    expect(revision).toMatchObject({
      title: input.title,
      status: "DRAFT",
      live: false,
      submitted: false,
    });
    expect(
      (await publicPortfolio(entityId)).find((item) => item.id === revision.id),
    ).toBeUndefined();
    expect(await publicPortfolioItem("aarambh-realty", "aarambh-heights")).toMatchObject({
      title: original.title,
      photoIds: [existingPhoto],
    });
    const newPhoto = (
      await db.execute<{ id: string }>(sql`
      INSERT INTO portfolio_item_media(portfolio_item_id, storage_object_key, display_order, media_role, width_px, height_px, mime_type)
      VALUES (${revision.id}::uuid, ${"portfolio/" + revision.id + "/new-fixture.webp"}, 1, 'COVER', 96, 64, 'image/webp') RETURNING id
    `)
    ).rows[0].id;
    await expect(submitPortfolioDraft(ownerId, revision.id)).resolves.toBeNull();
    const first = (await projectForReview(staff, revision.id))!;
    // A rollback to the previous staff function cannot accidentally publish a revision URL.
    await expect(
      db.execute(
        sql`SELECT rr_review_portfolio_item(${revision.id}::uuid,'APPROVE','Old release',ARRAY[${newPhoto}]::uuid[])`,
      ),
    ).rejects.toThrow();
    expect(first).toMatchObject({
      revision: true,
      originalSlug: "aarambh-heights",
      photos: [newPhoto],
    });
    await expect(savePortfolioDraft(ownerId, { ...input, id: revision.id })).resolves.toMatch(
      /no longer/,
    );
    await expect(
      decideProjectReview(staff, revision.id, first.submitted, "RETURN", "Clarify the title.", []),
    ).resolves.toBe(true);
    expect(
      (await ownerPortfolio(ownerId, entityId)).find(({ id }) => id === revision.id),
    ).toMatchObject({ reviewNote: "Clarify the title.", submitted: false });
    expect((await publicPortfolioItem("aarambh-realty", "aarambh-heights"))?.title).toBe(
      original.title,
    );
    await expect(
      savePortfolioDraft(ownerId, {
        ...input,
        id: revision.id,
        title: "Approved Aarambh Heights",
        purpose: "RENT",
      }),
    ).resolves.toBeNull();
    await expect(submitPortfolioDraft(ownerId, revision.id)).resolves.toBeNull();
    await expect(
      decideProjectReview(staff, revision.id, first.submitted, "APPROVE", "Stale", [newPhoto]),
    ).resolves.toBe(false);
    const latest = (await projectForReview(staff, revision.id))!;
    await expect(
      decideProjectReview(staff, revision.id, latest.submitted, "APPROVE", "Review", [
        existingPhoto,
      ]),
    ).rejects.toThrow();
    expect((await publicPortfolioItem("aarambh-realty", "aarambh-heights"))?.title).toBe(
      original.title,
    );
    await expect(
      decideProjectReview(staff, revision.id, latest.submitted, "APPROVE", "Reviewed revision", [
        newPhoto,
      ]),
    ).resolves.toBe(true);
    expect(await publicPortfolioItem("aarambh-realty", "aarambh-heights")).toMatchObject({
      id: originalId,
      title: "Approved Aarambh Heights",
      purpose: "RENT",
      price_context: "MONTH",
      featuredOrder: original.featuredOrder,
      photoIds: expect.arrayContaining([existingPhoto, newPhoto]),
    });
    expect(await publicProjectDetails(originalId)).toEqual(facts);
    expect((await ownerPortfolio(ownerId, entityId)).some(({ id }) => id === revision.id)).toBe(
      false,
    );
    expect((await publicPortfolio(entityId)).filter(({ id }) => id === originalId)).toHaveLength(1);
    expect(await publicPortfolioItem("aarambh-realty", revision.slug)).toBeUndefined();
    // A later edit may create a new revision without changing the published identity.
    await expect(savePortfolioDraft(ownerId, input)).resolves.toBeNull();
    expect(
      (await ownerPortfolio(ownerId, entityId)).filter(
        ({ revisionOfId }) => revisionOfId === originalId,
      ),
    ).toHaveLength(1);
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
  "round-trips a draft gallery and changes an approved gallery only after review",
  async () => {
    const { randomUUID } = await import("node:crypto");
    const db = getDatabase();
    const entityId = "20000000-0000-4000-8000-000000000001";
    const owner = "00000000-0000-4000-8000-000000000001";
    const cityId = (await ownerPortfolio(owner, entityId)).find(({ cityId }) => cityId)!.cityId;
    const staff = (
      await db.execute<{ id: string }>(sql`
      INSERT INTO staff_accounts (auth_user_id, email, role, status)
      VALUES (gen_random_uuid(), 'project-photo-plan@example.test', 'reviewer', 'ACTIVE') RETURNING id
    `)
    ).rows[0].id;
    const input = {
      entityId,
      id: "",
      title: "Photo plan fixture",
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
    const photo = () => {
      const id = randomUUID();
      return { id, key: `portfolio/${entityId}/${id}.webp`, width: 160, height: 120 };
    };
    const [a, b, c, d, rejected] = Array.from({ length: 5 }, photo);
    await expect(
      savePortfolioDraft(owner, input, {
        previous: [],
        order: [b.id, a.id, c.id],
        uploads: [a.id, b.id, c.id],
        prepared: [a, b, c],
      }),
    ).resolves.toBeNull();
    const draft = (await ownerPortfolio(owner, entityId)).find(
      ({ title }) => title === input.title,
    )!;
    expect(draft.editorPhotoIds).toEqual([b.id, a.id, c.id]);
    await expect(
      savePortfolioDraft(
        owner,
        { ...input, id: draft.id },
        {
          previous: [b.id, a.id, c.id],
          order: [c.id, b.id],
          uploads: [],
          prepared: [],
        },
      ),
    ).resolves.toBeNull();
    await expect(
      savePortfolioDraft(
        owner,
        { ...input, id: draft.id },
        {
          previous: [b.id, a.id, c.id],
          order: [],
          uploads: [],
          prepared: [],
        },
      ),
    ).rejects.toThrow(/another session/);

    await expect(submitPortfolioDraft(owner, draft.id)).resolves.toBeNull();
    const submission = (await projectForReview(staff, draft.id))!;
    await expect(
      decideProjectReview(staff, draft.id, submission.submitted, "APPROVE", "Approved", [
        c.id,
        b.id,
      ]),
    ).resolves.toBe(true);
    expect((await publicPortfolioItem("aarambh-realty", draft.slug))?.photoIds).toEqual([
      c.id,
      b.id,
    ]);

    await expect(
      savePortfolioDraft(
        owner,
        { ...input, id: draft.id },
        {
          previous: [c.id, b.id],
          order: [rejected.id, d.id, b.id],
          uploads: [d.id, rejected.id],
          prepared: [d, rejected],
        },
      ),
    ).resolves.toBeNull();
    const revision = (await ownerPortfolio(owner, entityId)).find(
      ({ revisionOfId }) => revisionOfId === draft.id,
    )!;
    expect(revision.editorPhotoIds).toEqual([rejected.id, d.id, b.id]);
    expect((await publicPortfolioItem("aarambh-realty", draft.slug))?.photoIds).toEqual([
      c.id,
      b.id,
    ]);

    await expect(submitPortfolioDraft(owner, revision.id)).resolves.toBeNull();
    const review = (await projectForReview(staff, revision.id))!;
    expect(review).toMatchObject({
      photos: [rejected.id, d.id],
      photoPlan: [rejected.id, d.id, b.id],
      removedPhotos: 1,
    });
    await expect(
      decideProjectReview(staff, revision.id, review.submitted, "RETURN", "Adjust the gallery", []),
    ).resolves.toBe(true);
    expect((await publicPortfolioItem("aarambh-realty", draft.slug))?.photoIds).toEqual([
      c.id,
      b.id,
    ]);

    await expect(submitPortfolioDraft(owner, revision.id)).resolves.toBeNull();
    const next = (await projectForReview(staff, revision.id))!;
    await expect(
      decideProjectReview(staff, revision.id, next.submitted, "APPROVE", "Approved", [d.id]),
    ).resolves.toBe(true);
    expect((await publicPortfolioItem("aarambh-realty", draft.slug))?.photoIds).toEqual([
      d.id,
      b.id,
    ]);
    expect(
      await db.execute(sql`SELECT 1 FROM portfolio_item_media WHERE id = ${c.id}::uuid`),
    ).toMatchObject({ rowCount: 0 });
  },
);
