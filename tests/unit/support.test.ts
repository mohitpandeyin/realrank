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
