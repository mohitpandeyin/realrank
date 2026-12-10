import "server-only";

import { sql } from "drizzle-orm";

import type { IssueType, SupportSource } from "@/features/support/options";
import { getDatabase } from "@/server/db/client";
import { storeScreenshot } from "@/server/media/support-screenshot";

export async function createSupportTicket(ticket: {
  ownerId: string | null;
  checkoutId: string | null;
  source: SupportSource;
  type: IssueType;
  description: string;
  phone: string;
  orderReference: string | null;
  screenshot?: Buffer;
}) {
  return getDatabase().transaction(async (transaction) => {
    await transaction.execute(sql`
      SELECT pg_advisory_xact_lock(hashtextextended(${`support:${ticket.phone}`}, 0))
    `);
    const result = await transaction.execute<{ id: string }>(sql`
      INSERT INTO support_tickets (
        owner_account_id, pending_checkout_id, source, issue_type, description, reply_phone,
        reported_order_reference
      )
      SELECT ${ticket.ownerId}::uuid, ${ticket.checkoutId}::uuid, ${ticket.source}, ${ticket.type},
             ${ticket.description}, ${ticket.phone}, ${ticket.orderReference}
      WHERE (
        SELECT count(*) FROM support_tickets WHERE reply_phone = ${ticket.phone}
          AND created_at > now() - interval '1 hour'
      ) < 3
      RETURNING id
    `);
    const id = result.rows[0]?.id ?? null;
    if (id && ticket.screenshot) {
      const key = await storeScreenshot(id, ticket.screenshot);
      await transaction.execute(sql`
        INSERT INTO support_attachments (ticket_id, object_key) VALUES (${id}::uuid, ${key})
      `);
    }
    return id;
  });
}
