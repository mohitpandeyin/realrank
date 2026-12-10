import "server-only";

import { sql } from "drizzle-orm";

import type { StaffRole } from "@/server/auth/staff";
import { getDatabase } from "@/server/db/client";
import type { IssueType } from "@/features/support/options";

export type TicketStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED";
type Staff = { id: string; role: StaffRole };
type TicketSummary = {
  id: string;
  issue_type: IssueType;
  status: TicketStatus;
  created_at: Date | string;
};
type Ticket = TicketSummary & {
  source: string;
  description: string;
  reply_phone: string;
  order_reference: string | null;
  object_key: string | null;
};

function normalizeCreatedAt<T extends { created_at: Date | string }>({ created_at, ...row }: T) {
  return { ...row, created_at: typeof created_at === "string" ? new Date(created_at) : created_at };
}

function permitted(staff: Staff) {
  return sql`EXISTS (
    SELECT 1 FROM staff_accounts s WHERE s.id = ${staff.id}::uuid AND s.status = 'ACTIVE'
      AND (s.role = 'administrator' OR
        (s.role = 'finance' AND t.issue_type = 'payment') OR
        (s.role = 'reviewer' AND t.issue_type <> 'payment'))
  )`;
}

export async function supportQueue(staff: Staff, status: TicketStatus) {
  const result = await getDatabase().execute<TicketSummary>(sql`
    SELECT t.id, t.issue_type, t.status, t.created_at FROM support_tickets t
    WHERE t.status = ${status} AND ${permitted(staff)}
    ORDER BY t.created_at DESC, t.id DESC LIMIT 50
  `);
  return result.rows.map(normalizeCreatedAt);
}

export async function supportTicket(staff: Staff, id: string) {
  const result = await getDatabase().execute<Ticket>(sql`
    SELECT t.id, t.issue_type, t.status, t.created_at, t.source, t.description, t.reply_phone,
           COALESCE(p.gateway_order_id, t.reported_order_reference) AS order_reference, a.object_key
    FROM support_tickets t
    LEFT JOIN payments p ON p.pending_checkout_id = t.pending_checkout_id
    LEFT JOIN support_attachments a ON a.ticket_id = t.id
    WHERE t.id = ${id}::uuid AND ${permitted(staff)}
  `);
  const row = result.rows[0];
  return row ? normalizeCreatedAt(row) : null;
}

export async function supportActivity(staff: Staff, id: string) {
  const result = await getDatabase().execute<{
    id: string;
    status: TicketStatus;
    note: string | null;
    email: string;
    created_at: Date | string;
  }>(sql`
    SELECT a.id, a.status, a.note, s.email, a.created_at FROM support_activity a
    JOIN support_tickets t ON t.id = a.ticket_id JOIN staff_accounts s ON s.id = a.staff_id
    WHERE t.id = ${id}::uuid AND ${permitted(staff)}
    ORDER BY a.created_at DESC, a.id DESC LIMIT 50
  `);
  return result.rows.map(normalizeCreatedAt);
}

export async function updateSupportTicket(
  staff: Staff,
  id: string,
  expected: TicketStatus,
  status: TicketStatus,
  note: string | null,
) {
  const result = await getDatabase().execute<{ id: string }>(sql`
    WITH changed AS (
      UPDATE support_tickets t SET status = ${status}
      WHERE t.id = ${id}::uuid AND t.status = ${expected} AND ${permitted(staff)}
        AND (t.status <> ${status} OR ${note}::text IS NOT NULL)
      RETURNING t.id
    )
    INSERT INTO support_activity (ticket_id, staff_id, previous_status, status, note)
    SELECT changed.id, ${staff.id}::uuid, ${expected}, ${status}, ${note} FROM changed
    RETURNING id
  `);
  return Boolean(result.rows[0]);
}
