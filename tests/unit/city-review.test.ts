import { sql } from "drizzle-orm";
import { expect, it } from "vitest";
import { getDatabase } from "@/server/db/client";
import { staffCities, staffCity, decideCity, cityActivity } from "@/server/db/queries/staff-cities";
import { searchCityCatalog } from "@/server/db/queries/city-catalog";
import { getPublicDiscovery } from "@/server/db/queries/public-discovery";
import { createNewEntityCheckout } from "@/server/db/queries/payment-checkouts";

it.skipIf(process.env.RR_TEST_PAYMENT_DB !== "1")(
  "audits catalogue review without changing an existing index",
  async () => {
    const db = getDatabase();
    const staff = (
      await db.execute<{
        id: string;
      }>(sql`INSERT INTO staff_accounts(auth_user_id,email,role,status) VALUES
    (gen_random_uuid(),'city-review@example.test','reviewer','ACTIVE'),
    (gen_random_uuid(),'city-finance@example.test','finance','ACTIVE') RETURNING id`)
    ).rows;
    const actor = staff[0].id;
    const id = "10000000-0000-4000-8000-000000000002";
    const initial = (await staffCity(actor, id))!;
    expect((await staffCities(actor, "Bhopal", 1)).map((c) => c.id)).toContain(id);
    expect(await staffCity(staff[1].id, id)).toBeNull();
    expect(await decideCity(staff[1].id, id, initial.updated, "BLOCKED", "QA")).toBe(false);
    expect(await decideCity(actor, id, initial.updated, "BLOCKED", "")).toBe(false);
    const ranks = (await getPublicDiscovery("bhopal", null)).entities;
    expect(await decideCity(actor, id, initial.updated, "REVIEW", "QA catalogue check")).toBe(true);
    try {
      expect(await decideCity(actor, id, initial.updated, "BLOCKED", "Stale")).toBe(false);
      expect(await searchCityCatalog("Bhopal")).toEqual([]);
      const publicCity = await getPublicDiscovery("bhopal", null);
      expect(publicCity.city.acceptingListings).toBe(false);
      expect(publicCity.entities).toEqual(ranks);
      await expect(
        createNewEntityCheckout(
          {
            citySlug: "bhopal",
            entityName: "QA",
            contactPhoneE164: "+919999999900",
            amountRupees: 10n,
            statusTokenHash: "unused",
          },
          {
            createOrder: async () => {
              throw new Error("Must not create order");
            },
          },
        ),
      ).resolves.toBeNull();
    } finally {
      const current = (await staffCity(actor, id))!;
      expect(await decideCity(actor, id, current.updated, "AVAILABLE", "QA restored")).toBe(true);
    }
    expect((await cityActivity(actor, id)).map((a) => a.catalog_status)).toEqual([
      "AVAILABLE",
      "REVIEW",
    ]);
    expect((await getPublicDiscovery("bhopal", null)).city.acceptingListings).toBe(true);
    await expect(
      db.execute(sql`DELETE FROM city_review_activity WHERE city_id=${id}::uuid`),
    ).rejects.toThrow();
  },
);
