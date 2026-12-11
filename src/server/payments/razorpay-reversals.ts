import "server-only";

import { sql } from "drizzle-orm";
import { z } from "zod";
import { getDatabase } from "@/server/db/client";

const paymentEvidence = z.object({
  id: z.string().min(1),
  order_id: z.string().min(1).nullable(),
  amount: z.number().int().positive(),
  amount_refunded: z.number().int().nonnegative(),
  currency: z.literal("INR"),
  captured: z.boolean(),
});

const refundEvidence = z.object({
  payload: z.object({
    payment: z.object({ entity: paymentEvidence }),
    refund: z.object({
      entity: z.object({
        id: z.string().min(1),
        payment_id: z.string().min(1),
        amount: z.number().int().positive(),
        currency: z.literal("INR"),
        status: z.literal("processed"),
      }),
    }),
  }),
});

const disputeEvidence = z.object({
  payload: z.object({
    payment: z.object({ entity: paymentEvidence }),
    dispute: z.object({
      entity: z.object({
        id: z.string().min(1),
        payment_id: z.string().min(1),
        amount: z.number().int().positive(),
        amount_deducted: z.number().int().nonnegative(),
        currency: z.literal("INR"),
        status: z.literal("lost"),
      }),
    }),
  }),
});

export function isReversalEvent(event: string) {
  return event.startsWith("refund.") || event.startsWith("payment.dispute.");
}

export async function processReversalEvent(eventId: string, event: string, payload: unknown) {
  return getDatabase().transaction(async (tx) => {
    const locked = (
      await tx.execute<{ processed_at: string | null }>(sql`
      SELECT processed_at FROM gateway_webhook_events WHERE id=${eventId}::uuid FOR UPDATE
    `)
    ).rows[0];
    if (locked?.processed_at) return { status: "duplicate" as const };

    async function finish(reason?: string) {
      await tx.execute(sql`UPDATE gateway_webhook_events SET processed_at=CASE WHEN ${reason ?? null}::text IS NULL THEN now() ELSE NULL END,
        processing_error=${reason ?? null} WHERE id=${eventId}::uuid`);
      return { status: reason ? ("review" as const) : ("processed" as const) };
    }

    if (
      event === "refund.created" ||
      event === "refund.speed_changed" ||
      event === "payment.dispute.won"
    )
      return finish();
    const refund = event === "refund.processed" ? refundEvidence.safeParse(payload) : null;
    const dispute = event === "payment.dispute.lost" ? disputeEvidence.safeParse(payload) : null;
    if (!refund?.success && !dispute?.success) {
      return finish("Provider refund or dispute event requires finance review.");
    }
    const evidence = refund?.success ? refund.data.payload : dispute!.data!.payload;
    const payment = evidence.payment.entity;
    const reversal = refund?.success
      ? refund.data.payload.refund.entity
      : dispute!.data!.payload.dispute.entity;
    if (reversal.payment_id !== payment.id)
      throw new Error("Reversal payment evidence does not match.");
    if (!payment.captured) {
      // An uncaptured auto-refund has no Rank contribution to reverse.
      return refund?.success ? finish() : finish("Uncaptured dispute requires finance review.");
    }
    if (!payment.order_id) throw new Error("Captured reversal missing order reference.");
    const record = (
      await tx.execute<{
        id: string;
        status: string;
        refund_state: string;
        gross: string;
        entity_id: string;
      }>(sql`
      SELECT id,status,refund_state,captured_gross_paise::text AS gross,entity_id
      FROM payments WHERE gateway='RAZORPAY' AND gateway_order_id=${payment.order_id}
      AND gateway_payment_id=${payment.id} FOR UPDATE
    `)
    ).rows[0];
    if (!record || !record.gross || BigInt(record.gross) !== BigInt(payment.amount)) {
      throw new Error("Reversal does not match a recorded capture.");
    }
    const nextStatus = refund?.success ? "REFUNDED" : "CHARGEBACK";
    const full = refund?.success
      ? reversal.amount === payment.amount && payment.amount_refunded === payment.amount
      : reversal.amount === payment.amount &&
        dispute!.data!.payload.dispute.entity.amount_deducted === payment.amount &&
        payment.amount_refunded === 0;
    if (!full) return finish("Partial or overlapping reversal requires allocation review.");
    if (
      record.status !== nextStatus &&
      (record.status !== "CAPTURED" ||
        !["NONE", "PENDING", "DISPUTED"].includes(record.refund_state))
    ) {
      return finish("Conflicting payment state requires finance review.");
    }
    const lines = (
      await tx.execute<{
        id: string;
        purpose: string;
        amount: string;
        contribution_id: string | null;
      }>(sql`
      SELECT l.id,l.purpose,l.amount_paise::text AS amount,r.id AS contribution_id
      FROM payment_line_items l LEFT JOIN ranking_contributions r ON r.payment_line_item_id=l.id AND r.source='PAYMENT'
      WHERE l.payment_id=${record.id}::uuid
    `)
    ).rows;
    const line = lines[0];
    if (
      lines.length !== 1 ||
      line.purpose !== "RANK_CONTRIBUTION" ||
      !line.contribution_id ||
      BigInt(line.amount) !== BigInt(record.gross)
    ) {
      return finish("City-slot or mixed allocation reversal requires finance review.");
    }
    if (record.status === nextStatus) {
      const existing = await tx.execute(
        sql`SELECT 1 FROM ranking_contributions WHERE reversal_of_id=${line.contribution_id}::uuid AND entity_id=${record.entity_id}::uuid AND amount_paise=${-BigInt(record.gross)}::bigint AND reason_code=${refund?.success ? "RAZORPAY_REFUND" : "RAZORPAY_CHARGEBACK"}`,
      );
      return existing.rows.length
        ? finish()
        : finish("Terminal payment without matching reversal requires finance review.");
    }
    const inserted = await tx.execute(sql`
      INSERT INTO ranking_contributions(entity_id,amount_paise,source,reason_code,reversal_of_id)
      SELECT entity_id,-amount_paise,'REVERSAL',${refund?.success ? "RAZORPAY_REFUND" : "RAZORPAY_CHARGEBACK"},id
      FROM ranking_contributions WHERE id=${line.contribution_id}::uuid AND entity_id=${record.entity_id}::uuid
        AND amount_paise=${BigInt(record.gross)} AND source='PAYMENT'
      ON CONFLICT (reversal_of_id) DO NOTHING RETURNING id
    `);
    if (!inserted.rows.length)
      return finish("Existing or inconsistent Rank reversal requires finance review.");
    await tx.execute(
      sql`UPDATE payments SET status=${nextStatus},refund_state=${refund?.success ? "FULL" : "DISPUTED"} WHERE id=${record.id}::uuid`,
    );
    await tx.execute(
      sql`UPDATE payment_success_sessions SET status='REVOKED' WHERE payment_id=${record.id}::uuid AND status='ACTIVE'`,
    );
    return finish();
  });
}
