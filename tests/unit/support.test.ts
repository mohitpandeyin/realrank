import { sql } from "drizzle-orm";
import { expect, it } from "vitest";

import { getDatabase } from "@/server/db/client";
import { createSupportTicket } from "@/server/db/queries/support";

it.skipIf(process.env.RR_TEST_PAYMENT_DB !== "1")(
  "stores reports privately and serializes the per-phone submission limit",
  async () => {
    const db = getDatabase();
    const phone = "+919999999097";
    const reports = await Promise.all(
      Array.from({ length: 4 }, () =>
        createSupportTicket({
          ownerId: null,
          checkoutId: null,
          source: "public",
          type: "payment",
          description: "Test payment report",
          phone,
          orderReference: "order_QA",
        }),
      ),
    );

    expect(reports.filter(Boolean)).toHaveLength(3);
    const stored = await db.execute(sql`
      SELECT status, reported_order_reference, pending_checkout_id
      FROM support_tickets WHERE reply_phone = ${phone}
    `);
    expect(stored.rows).toEqual(
      Array.from({ length: 3 }, () => ({
        status: "OPEN",
        reported_order_reference: "order_QA",
        pending_checkout_id: null,
      })),
    );

    const table = await db.execute(sql`
      SELECT relrowsecurity FROM pg_class WHERE oid = 'public.support_tickets'::regclass
    `);
    expect(table.rows[0]).toEqual({ relrowsecurity: true });

    await db.transaction(async (transaction) => {
      await transaction.execute(sql`CREATE ROLE realrank_support_test_guest NOLOGIN`);
      const access = await transaction.execute(sql`
        SELECT has_table_privilege('realrank_support_test_guest', 'public.support_tickets', 'SELECT')
          AS can_read,
          has_table_privilege('realrank_support_test_guest', 'public.support_tickets', 'INSERT')
          AS can_insert
      `);
      expect(access.rows[0]).toEqual({ can_read: false, can_insert: false });
      await transaction.execute(sql`DROP ROLE realrank_support_test_guest`);
    });
  },
);

it.skipIf(process.env.RR_TEST_PAYMENT_DB !== "1")(
  "restricts support by role and writes resolution history only once",
  async () => {
    const db = getDatabase();
    const { supportActivity, supportQueue, supportTicket, updateSupportTicket } =
      await import("@/server/db/queries/staff-support");
    const rows = (
      await db.execute<{ id: string; role: "reviewer" | "finance" }>(sql`
      INSERT INTO staff_accounts (auth_user_id, email, role, status)
      VALUES (gen_random_uuid(), 'reviewer@example.test', 'reviewer', 'ACTIVE'),
             (gen_random_uuid(), 'finance@example.test', 'finance', 'ACTIVE')
      RETURNING id, role
    `)
    ).rows;
    const reviewer = rows[0];
    const finance = rows[1];
    const ticket = await createSupportTicket({
      ownerId: null,
      checkoutId: null,
      source: "public",
      type: "payment",
      description: "A test payment issue",
      phone: "+919999999098",
      orderReference: "order_TestOps",
    });
    expect(ticket).toBeTruthy();
    await expect(supportTicket(reviewer, ticket!)).resolves.toBeNull();
    await expect(
      updateSupportTicket(reviewer, ticket!, "OPEN", "RESOLVED", "Specimen"),
    ).resolves.toBe(false);
    await expect(supportTicket(finance, ticket!)).resolves.toMatchObject({
      status: "OPEN",
      created_at: expect.any(Date),
    });
    const queueEntry = (await supportQueue(finance, "OPEN")).find(({ id }) => id === ticket);
    expect(queueEntry?.created_at.toISOString()).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    const outcomes = await Promise.all([
      updateSupportTicket(finance, ticket!, "OPEN", "RESOLVED", "First update"),
      updateSupportTicket(finance, ticket!, "OPEN", "RESOLVED", "Second update"),
    ]);
    expect(outcomes.filter(Boolean)).toHaveLength(1);
    const activity = await db.execute(
      sql`SELECT status FROM support_activity WHERE ticket_id = ${ticket}::uuid`,
    );
    expect(activity.rows).toEqual([{ status: "RESOLVED" }]);
    await expect(supportActivity(finance, ticket!)).resolves.toEqual([
      expect.objectContaining({ created_at: expect.any(Date), status: "RESOLVED" }),
    ]);
    await expect(
      db.execute(
        sql`UPDATE support_activity SET note = 'Changed' WHERE ticket_id = ${ticket}::uuid`,
      ),
    ).rejects.toThrow();
  },
);

it("rejects bogus screenshot bytes and strips metadata from accepted images", async () => {
  const { sanitizeScreenshot } = await import("@/server/media/support-screenshot");
  const sharp = (await import("sharp")).default;
  await expect(sanitizeScreenshot(new File(["not an image"], "fake.png"))).rejects.toThrow();
  const input = await sharp({
    create: { width: 64, height: 32, channels: 3, background: "white" },
  })
    .withMetadata()
    .png()
    .toBuffer();
  const output = await sanitizeScreenshot(new File([new Uint8Array(input)], "valid.png"));
  const metadata = await sharp(output).metadata();
  expect(metadata).toMatchObject({ width: 64, height: 32, format: "webp" });
  expect(metadata.exif).toBeUndefined();
});
