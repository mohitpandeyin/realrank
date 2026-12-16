import { sql } from "drizzle-orm";
import { expect, it } from "vitest";
import { getDatabase } from "@/server/db/client";
import {
  staffEntities,
  staffEntity,
  decideEntity,
  entityActivity,
} from "@/server/db/queries/staff-entities";
import { ownerEntityReview, publicProfile } from "@/server/db/queries/profiles";

it.skipIf(process.env.RR_TEST_PAYMENT_DB !== "1")(
  "protects entity evidence and audits suspension without touching Rank",
  async () => {
    const db = getDatabase();
    const id = "20000000-0000-4000-8000-000000000002";
    const owner = "00000000-0000-4000-8000-000000000001";
    const staff = (
      await db.execute<{ id: string; role: string; status: string }>(sql`
    INSERT INTO staff_accounts (auth_user_id, email, role, status) VALUES
      (gen_random_uuid(), 'entity-reviewer@example.test', 'reviewer', 'ACTIVE'),
      (gen_random_uuid(), 'entity-finance@example.test', 'finance', 'ACTIVE'),
      (gen_random_uuid(), 'entity-pending@example.test', 'reviewer', 'PENDING')
    RETURNING id,role,status
  `)
    ).rows;
    const reviewer = staff[0].id;
    await db.execute(
      sql`UPDATE entities SET owner_account_id = ${owner}::uuid WHERE id = ${id}::uuid`,
    );
    const ledger = () =>
      db.execute(
        sql`SELECT (SELECT count(*) FROM ranking_contributions WHERE entity_id = ${id}::uuid) AS contributions, (SELECT count(*) FROM city_slots WHERE entity_id = ${id}::uuid) AS slots, (SELECT count(*) FROM payments WHERE entity_id = ${id}::uuid) AS payments`,
      );
    const before = (await ledger()).rows;
    const initial = (await staffEntity(reviewer, id))!;
    expect(initial.public_name).toBe("Apollo Realty");
    for (const query of ["Apollo", "9999999982", "Indore", id]) {
      expect((await staffEntities(reviewer, query, 1)).some((row) => row.id === id)).toBe(true);
    }
    for (const denied of staff.slice(1)) {
      expect(await staffEntity(denied.id, id)).toBeNull();
      expect(await staffEntities(denied.id, "", 1)).toEqual([]);
      expect(await decideEntity(denied.id, id, initial.updated, "SUSPEND", "Reason")).toBe(false);
    }
    expect(await decideEntity(reviewer, id, initial.updated, "SUSPEND", " ")).toBe(false);
    expect(await decideEntity(reviewer, id, initial.updated, "NOTE", "Private note")).toBe(true);
    expect(await ownerEntityReview(owner, id)).toMatchObject({ request: null });
    expect(
      await decideEntity(reviewer, id, initial.updated, "REQUEST_CHANGES", "Clarify description"),
    ).toBe(true);
    expect(await ownerEntityReview(owner, id)).toMatchObject({ request: "Clarify description" });
    await db.execute(
      sql`UPDATE entities SET public_slug = 'test-realty-review-fixture' WHERE id = ${id}::uuid`,
    );
    const fixture = (await staffEntity(reviewer, id))!;
    expect(
      await decideEntity(
        reviewer,
        id,
        fixture.updated,
        "REQUEST_CHANGES",
        "Staging QA — owner change request acceptance; no action needed.",
      ),
    ).toBe(true);
    expect(await ownerEntityReview(owner, id)).toMatchObject({ request: "Clarify description" });
    await db.execute(
      sql`UPDATE entities SET public_slug = ${initial.public_slug} WHERE id = ${id}::uuid`,
    );
    expect(await ownerEntityReview("00000000-0000-4000-8000-000000000002", id)).toBeNull();
    const current = (await staffEntity(reviewer, id))!;
    expect(await decideEntity(reviewer, id, current.updated, "SUSPEND", "QA")).toBe(true);
    expect(await decideEntity(reviewer, id, initial.updated, "SUSPEND", "Stale")).toBe(false);
    expect(await publicProfile(initial.public_slug)).toBeUndefined();
    const suspended = (await staffEntity(reviewer, id))!;
    expect(suspended.rank_paise).toBe(initial.rank_paise);
    expect(suspended.coverage.every((c) => c.position === null)).toBe(true);
    expect(await decideEntity(reviewer, id, suspended.updated, "RESTORE", "QA complete")).toBe(
      true,
    );
    expect(await publicProfile(initial.public_slug)).toBeDefined();
    expect((await staffEntity(reviewer, id))?.rank_paise).toBe(initial.rank_paise);
    expect((await ledger()).rows).toEqual(before);
    const audit = await entityActivity(reviewer, id);
    expect(audit.map((a) => a.action)).toEqual([
      "RESTORE",
      "SUSPEND",
      "REQUEST_CHANGES",
      "REQUEST_CHANGES",
      "NOTE",
    ]);
    await expect(
      db.execute(sql`DELETE FROM entity_review_activity WHERE entity_id = ${id}::uuid`),
    ).rejects.toThrow();
  },
);
