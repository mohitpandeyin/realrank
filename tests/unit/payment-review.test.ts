import { sql } from "drizzle-orm";
import { expect, it } from "vitest";
import { getDatabase } from "@/server/db/client";
import {
  staffPayments,
  staffPayment,
  decidePayment,
  paymentActivity,
} from "@/server/db/queries/staff-payments";

it.skipIf(process.env.RR_TEST_PAYMENT_DB !== "1")(
  "restricts reconciliation and records review without altering financial state",
  async () => {
    const db = getDatabase();
    const staff = (
      await db.execute<{
        id: string;
      }>(sql`INSERT INTO staff_accounts(auth_user_id,email,role,status) VALUES
 (gen_random_uuid(),'payment-finance@example.test','finance','ACTIVE'),
 (gen_random_uuid(),'payment-reviewer@example.test','reviewer','ACTIVE'),
 (gen_random_uuid(),'payment-pending@example.test','finance','PENDING') RETURNING id`)
    ).rows;
    const finance = staff[0].id;
    const records = await staffPayments(
      finance,
      "order_fixture_20000000000040008000000000000001",
      1,
    );
    expect(records).toHaveLength(1);
    const initial = (await staffPayment(finance, records[0].id))!;
    expect(initial.status).toBe("CAPTURED");
    expect(initial.allocations).toHaveLength(1);
    expect(initial.allocations[0].rank).toBe(initial.gross);
    for (const denied of staff.slice(1)) {
      expect(await staffPayments(denied.id, "", 1)).toEqual([]);
      expect(await staffPayment(denied.id, initial.id)).toBeNull();
      expect(
        await decidePayment(denied.id, initial.id, initial.updated, null, "RECONCILED", "QA"),
      ).toBe(false);
    }
    expect(await decidePayment(finance, initial.id, initial.updated, null, "RECONCILED", " ")).toBe(
      false,
    );
    const actions = await Promise.all([
      decidePayment(finance, initial.id, initial.updated, null, "RECONCILED", "Evidence checked"),
      decidePayment(finance, initial.id, initial.updated, null, "ESCALATED", "Concurrent review"),
    ]);
    expect(actions.filter(Boolean)).toHaveLength(1);
    const reviewed = (await staffPayment(finance, initial.id))!;
    expect(
      await decidePayment(
        finance,
        initial.id,
        initial.updated,
        reviewed.version,
        "REFUND_REQUESTED",
        "QA request only",
      ),
    ).toBe(true);
    const final = (await staffPayment(finance, initial.id))!;
    expect(final).toEqual({ ...initial, review: "REFUND_REQUESTED", version: final.version });
    expect(
      await decidePayment(
        finance,
        initial.id,
        initial.updated,
        final.version,
        "REFUND_REQUESTED",
        "Duplicate",
      ),
    ).toBe(false);
    expect(await paymentActivity(finance, initial.id)).toHaveLength(2);
    await expect(
      db.execute(sql`DELETE FROM payment_review_activity WHERE payment_id=${initial.id}::uuid`),
    ).rejects.toThrow();
  },
);
