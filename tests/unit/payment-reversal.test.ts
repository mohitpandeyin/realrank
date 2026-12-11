import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { expect, it } from "vitest";
import { getDatabase } from "@/server/db/client";
import { createNewEntityCheckout } from "@/server/db/queries/payment-checkouts";
import { tokenDigest } from "@/server/payments/session-token";
import { processRazorpayWebhook } from "@/server/payments/razorpay-webhook";

it.skipIf(process.env.RR_TEST_PAYMENT_DB !== "1")(
  "reverses only complete confirmed Rank allocations and keeps ambiguous evidence for review",
  async () => {
    const db = getDatabase();
    async function fixture() {
      const orderId = "order_refund_qa_" + randomUUID();
      const paymentId = "pay_refund_qa_" + randomUUID();
      const checkout = await createNewEntityCheckout(
        {
          citySlug: "indore",
          entityName: "Synthetic reversal QA",
          contactPhoneE164: "+919999998765",
          amountRupees: 10n,
          statusTokenHash: tokenDigest(randomUUID()),
        },
        {
          createOrder: async (request) => ({
            id: orderId,
            status: "created",
            currency: request.currency,
            amountPaise: request.amountPaise,
          }),
        },
      );
      if (!checkout) throw new Error("Missing checkout.");
      const payment = {
        id: paymentId,
        order_id: orderId,
        amount: 1000,
        currency: "INR",
        status: "captured",
        captured: true,
      };
      const capture = { event: "payment.captured", payload: { payment: { entity: payment } } };
      await processRazorpayWebhook(randomUUID(), capture);
      const record = (
        await db.execute<{ id: string; entity_id: string }>(
          sql`SELECT id,entity_id FROM payments WHERE gateway_order_id=${orderId}`,
        )
      ).rows[0];
      const evidence = (event: string, amount: number, refunded: number) => ({
        event,
        payload: {
          payment: { entity: { ...payment, amount_refunded: refunded } },
          refund: {
            entity: {
              id: "rfnd_qa",
              payment_id: paymentId,
              amount,
              currency: "INR",
              status: "processed",
            },
          },
          dispute: {
            entity: {
              id: "disp_qa",
              payment_id: paymentId,
              amount,
              amount_deducted: amount,
              currency: "INR",
              status: "lost",
            },
          },
        },
      });
      const read = async () =>
        (
          await db.execute<{
            status: string;
            refund_state: string;
            total: string;
            reversals: number;
          }>(
            sql`SELECT p.status,p.refund_state,e.shared_total_ranking_credit_paise::text AS total,(SELECT count(*)::int FROM ranking_contributions WHERE entity_id=e.id AND source='REVERSAL') AS reversals FROM payments p JOIN entities e ON e.id=p.entity_id WHERE p.id=${record.id}::uuid`,
          )
        ).rows[0];
      return { capture, evidence, read };
    }

    const refunded = await fixture();
    const payload = refunded.evidence("refund.processed", 1000, 1000);
    const webhookId = randomUUID();
    expect(await processRazorpayWebhook(webhookId, payload)).toEqual({ status: "processed" });
    expect(await processRazorpayWebhook(webhookId, payload)).toEqual({ status: "duplicate" });
    expect(await processRazorpayWebhook(randomUUID(), payload)).toEqual({ status: "processed" });
    expect(await processRazorpayWebhook(randomUUID(), refunded.capture)).toEqual({
      status: "processed",
    });
    expect(await refunded.read()).toEqual({
      status: "REFUNDED",
      refund_state: "FULL",
      total: "0",
      reversals: 1,
    });

    const disputed = await fixture();
    expect(
      await processRazorpayWebhook(
        randomUUID(),
        disputed.evidence("payment.dispute.lost", 1000, 0),
      ),
    ).toEqual({ status: "processed" });
    expect(await disputed.read()).toEqual({
      status: "CHARGEBACK",
      refund_state: "DISPUTED",
      total: "0",
      reversals: 1,
    });

    const partial = await fixture();
    const partialId = randomUUID();
    expect(
      await processRazorpayWebhook(partialId, partial.evidence("refund.processed", 500, 500)),
    ).toEqual({ status: "review" });
    expect(await partial.read()).toEqual({
      status: "CAPTURED",
      refund_state: "NONE",
      total: "1000",
      reversals: 0,
    });
    expect(
      (
        await db.execute<{ review: boolean }>(
          sql`SELECT processing_error IS NOT NULL AND processed_at IS NULL AS review FROM gateway_webhook_events WHERE gateway_event_id=${partialId}`,
        )
      ).rows[0].review,
    ).toBe(true);
  },
);
