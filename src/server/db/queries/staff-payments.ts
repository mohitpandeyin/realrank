import "server-only";
import { sql } from "drizzle-orm";
import { getDatabase } from "@/server/db/client";

export type PaymentDecision = "RECONCILED" | "ESCALATED" | "REFUND_REQUESTED";
const permission = (id: string) =>
  sql`EXISTS (SELECT 1 FROM staff_accounts WHERE id = ${id}::uuid AND status = 'ACTIVE' AND role IN ('finance', 'administrator'))`;
const eventMatches = sql`(w.payload #>> '{payload,payment,entity,order_id}' = p.gateway_order_id OR w.payload #>> '{payload,payment,entity,id}' = p.gateway_payment_id OR w.payload #>> '{payload,refund,entity,payment_id}' = p.gateway_payment_id OR w.payload #>> '{payload,dispute,entity,payment_id}' = p.gateway_payment_id)`;
const fields = sql`p.id, p.status, p.refund_state, p.gateway_order_id, p.gateway_payment_id,
  p.captured_gross_paise::text AS gross, p.updated_at::text AS updated,
  p.created_at::text AS created, COALESCE(e.public_name, c.requested_entity_name) AS entity_name,
  c.intent, c.status AS checkout_status, c.id AS checkout_id,
  (SELECT a.action FROM payment_review_activity a WHERE a.payment_id = p.id AND a.payment_updated_at = p.updated_at ORDER BY a.created_at DESC, a.id DESC LIMIT 1) AS review,
  (SELECT a.id FROM payment_review_activity a WHERE a.payment_id = p.id ORDER BY a.created_at DESC, a.id DESC LIMIT 1) AS version,
  EXISTS (SELECT 1 FROM gateway_webhook_events w WHERE ${eventMatches} AND w.processing_error IS NOT NULL AND w.processed_at IS NULL) AS needs_review,
  COALESCE((SELECT sum(amount_paise) FROM pending_checkout_line_items WHERE pending_checkout_id = c.id),0)::text AS quoted`;
type Entry = {
  id: string;
  status: string;
  refund_state: string;
  gateway_order_id: string;
  gateway_payment_id: string | null;
  gross: string | null;
  updated: string;
  created: string;
  entity_name: string | null;
  intent: string;
  checkout_status: string;
  checkout_id: string;
  review: PaymentDecision | null;
  version: string | null;
  quoted: string;
  needs_review: boolean;
};
export async function staffPayments(staffId: string, q: string, page: number) {
  return (
    await getDatabase().execute<Entry>(sql`
    SELECT ${fields} FROM payments p JOIN pending_checkouts c ON c.id = p.pending_checkout_id
    LEFT JOIN entities e ON e.id = p.entity_id
    WHERE ${permission(staffId)} AND (strpos(lower(concat_ws(' ',p.id,c.id,p.gateway_order_id,p.gateway_payment_id,e.public_name,c.requested_entity_name)),lower(${q})) > 0)
    ORDER BY p.created_at DESC,p.id LIMIT 26 OFFSET ${(page - 1) * 25}
  `)
  ).rows;
}
export async function staffPayment(staffId: string, id: string) {
  return (
    (
      await getDatabase().execute<
        Entry & {
          captured: string | null;
          allocations: {
            id: string;
            purpose: string;
            amount: string;
            reference: string;
            rank: string;
            slot: number | null;
          }[];
          events: {
            id: string;
            type: string;
            valid: boolean;
            processed: string | null;
            received: string;
            needsReview: boolean;
          }[];
        }
      >(sql`
    SELECT ${fields}, p.captured_at::text AS captured,
    COALESCE((SELECT json_agg(json_build_object('id',l.id,'purpose',l.purpose,'amount',l.amount_paise::text,'reference',l.allocation_reference,
      'rank',COALESCE((SELECT sum(r.amount_paise) FROM ranking_contributions r WHERE r.payment_line_item_id=l.id OR r.reversal_of_id IN (SELECT id FROM ranking_contributions WHERE payment_line_item_id=l.id)),0)::text,
      'slot',(SELECT slot_number FROM city_slots WHERE purchase_payment_line_item_id=l.id)) ORDER BY l.id)
      FROM payment_line_items l WHERE l.payment_id=p.id),'[]'::json) AS allocations,
    COALESCE((SELECT json_agg(json_build_object('id',w.gateway_event_id,'type',w.event_type,'valid',w.signature_valid,'processed',w.processed_at::text,'received',w.received_at::text,'needsReview',w.processing_error IS NOT NULL) ORDER BY w.received_at DESC)
      FROM (SELECT * FROM gateway_webhook_events w WHERE ${eventMatches} ORDER BY received_at DESC LIMIT 50) w),'[]'::json) AS events
    FROM payments p JOIN pending_checkouts c ON c.id=p.pending_checkout_id LEFT JOIN entities e ON e.id=p.entity_id
    WHERE p.id=${id}::uuid AND ${permission(staffId)}
  `)
    ).rows[0] ?? null
  );
}
export async function paymentActivity(staffId: string, id: string) {
  return (
    await getDatabase().execute<{
      id: string;
      action: PaymentDecision;
      reason: string;
      email: string;
      created: string;
      payment_status: string;
    }>(sql`
    SELECT a.id,a.action,a.reason,s.email,a.created_at::text AS created,a.payment_status FROM payment_review_activity a JOIN staff_accounts s ON s.id=a.staff_id
    WHERE a.payment_id=${id}::uuid AND ${permission(staffId)} ORDER BY a.created_at DESC,a.id DESC
  `)
  ).rows;
}
export async function decidePayment(
  staffId: string,
  id: string,
  expected: string,
  version: string | null,
  action: PaymentDecision,
  reason: string,
) {
  if (
    !reason.trim() ||
    reason.trim().length > 1000 ||
    !["RECONCILED", "ESCALATED", "REFUND_REQUESTED"].includes(action)
  )
    return false;
  return getDatabase().transaction(async (tx) => {
    if (
      !(
        await tx.execute(
          sql`SELECT 1 FROM staff_accounts WHERE id=${staffId}::uuid AND status='ACTIVE' AND role IN ('finance','administrator') FOR SHARE`,
        )
      ).rows.length
    )
      return false;
    const p = (
      await tx.execute<{ status: string; refund_state: string }>(
        sql`SELECT status,refund_state FROM payments WHERE id=${id}::uuid AND updated_at=${expected}::timestamptz FOR UPDATE`,
      )
    ).rows[0];
    if (!p) return false;
    const last = (
      await tx.execute<{ id: string }>(
        sql`SELECT id FROM payment_review_activity WHERE payment_id=${id}::uuid ORDER BY created_at DESC,id DESC LIMIT 1`,
      )
    ).rows[0];
    if ((last?.id ?? null) !== version) return false;
    if (action === "REFUND_REQUESTED") {
      if (p.status !== "CAPTURED" || p.refund_state !== "NONE") return false;
      if (
        (
          await tx.execute(
            sql`SELECT 1 FROM payment_review_activity WHERE payment_id=${id}::uuid AND action='REFUND_REQUESTED'`,
          )
        ).rows.length
      )
        return false;
    }
    await tx.execute(
      sql`INSERT INTO payment_review_activity(payment_id,staff_id,action,payment_status,payment_updated_at,reason) VALUES (${id}::uuid,${staffId}::uuid,${action},${p.status},${expected}::timestamptz,${reason.trim()})`,
    );
    return true;
  });
}
