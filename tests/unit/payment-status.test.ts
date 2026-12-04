import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";

import { getDatabase } from "@/server/db/client";
import { createNewEntityCheckout } from "@/server/db/queries/payment-checkouts";
import {
  issueOnboardingSession,
  readOnboardingSession,
  readPaymentStatus,
} from "@/server/payments/payment-status";
import { processRazorpayWebhook } from "@/server/payments/razorpay-webhook";
import { makePaymentToken, tokenDigest } from "@/server/payments/session-token";

describe.skipIf(process.env.RR_TEST_PAYMENT_DB !== "1")(
  "payment status against a disposable seeded database",
  () => {
    it("requires the initiating browser, then issues one onboarding session after capture", async () => {
      const token = makePaymentToken();
      const gatewayOrderId = `order_${randomUUID()}`;
      const checkout = await createNewEntityCheckout(
        {
          citySlug: "indore",
          entityName: "Payment status integration fixture",
          contactPhoneE164: "+919999999990",
          amountRupees: 10n,
          statusTokenHash: tokenDigest(token),
        },
        {
          async createOrder(order) {
            return {
              id: gatewayOrderId,
              status: "created",
              currency: order.currency,
              amountPaise: order.amountPaise,
            };
          },
        },
      );
      if (!checkout) throw new Error("Missing seeded Indore checkout");

      await expect(readPaymentStatus(checkout.checkoutId, makePaymentToken())).resolves.toBeNull();
      await expect(readPaymentStatus(checkout.checkoutId, token)).resolves.toMatchObject({
        checkout_status: "ORDERED",
        payment_status: "ORDER_CREATED",
      });
      await expect(issueOnboardingSession(checkout.checkoutId, token)).resolves.toBeNull();

      await processRazorpayWebhook(randomUUID(), {
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: `pay_${randomUUID()}`,
              order_id: gatewayOrderId,
              amount: 1000,
              currency: "INR",
              status: "captured",
              captured: true,
            },
          },
        },
      });
      await expect(readPaymentStatus(checkout.checkoutId, token)).resolves.toMatchObject({
        checkout_status: "CAPTURED",
        payment_status: "CAPTURED",
      });
      const [session, repeated] = await Promise.all([
        issueOnboardingSession(checkout.checkoutId, token),
        issueOnboardingSession(checkout.checkoutId, token),
      ]);
      if (!session) throw new Error("Captured payment did not produce an onboarding session");
      expect(session.expiresAt.getTime()).toBeGreaterThan(Date.now());
      expect(repeated).toEqual(session);
      await expect(readOnboardingSession(session.token)).resolves.toMatchObject({
        public_name: "Payment status integration fixture",
        city_name: "Indore",
        last_four: "9990",
      });

      await getDatabase().execute(sql`
      UPDATE payment_success_sessions SET status = 'CONSUMED', consumed_at = now()
      WHERE token_hash = ${tokenDigest(session.token)}
    `);
      await expect(readOnboardingSession(session.token)).resolves.toBeNull();
      await expect(issueOnboardingSession(checkout.checkoutId, token)).resolves.toBeNull();
    });
  },
);
