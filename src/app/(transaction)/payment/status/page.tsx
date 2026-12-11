import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { CircleCheck, CircleX, Clock3, Info } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";

import { continueToOnboarding } from "@/features/payments/actions";
import { StatusControls } from "@/features/payments/StatusControls";
import styles from "@/features/payments/Payment.module.css";
import { readPaymentStatus } from "@/server/payments/payment-status";
import { checkoutCookie, isCheckoutId, isPaymentToken } from "@/server/payments/session-token";

export const metadata: Metadata = { title: "Payment status" };

export default async function PaymentStatusPage({ searchParams }: PageProps<"/payment/status">) {
  const { checkout } = await searchParams;
  const token = isCheckoutId(checkout)
    ? (await cookies()).get(checkoutCookie(checkout))?.value
    : undefined;
  const status =
    isCheckoutId(checkout) && isPaymentToken(token)
      ? await readPaymentStatus(checkout, token)
      : null;

  if (!status) {
    return (
      <section className={styles.rrPayment}>
        <h1>Payment status unavailable</h1>
        <p>
          Open payment status from the browser where you started checkout. If money was deducted,
          contact support before paying again.
        </p>
        <Link href="/help?context=payment">Get help</Link>
      </section>
    );
  }

  const captured = status.checkout_status === "CAPTURED" && status.payment_status === "CAPTURED";
  const reversed = ["REFUNDED", "PARTIALLY_REFUNDED", "CHARGEBACK"].includes(status.payment_status);
  const closed = ["FAILED", "CANCELLED", "EXPIRED"].includes(status.checkout_status);
  const pending = !captured && !closed && !reversed;
  const heading = captured
    ? "Payment confirmed"
    : reversed
      ? "Payment updated"
      : closed
        ? "Payment couldn’t be completed"
        : "Confirming your payment";
  const topUp = status.intent === "RANK_TOP_UP";
  const citySlot = status.intent === "CITY_SLOT_PURCHASE";
  const message = captured
    ? topUp
      ? "Your payment was added to your shared Rank total."
      : citySlot
        ? "Your city slot is available in My Profile. Your Rank total is unchanged."
        : "Verify your phone number to manage your listing."
    : reversed
      ? "The payment status has changed. Contact support with your order number for details."
      : closed
        ? "If money was deducted, contact support with your order number before trying again."
        : "We’re waiting for Razorpay to confirm the payment. If you paid, please don’t pay again.";

  return (
    <section className={`${styles.rrPayment} ${styles.rrStatusCard}`}>
      <span
        className={styles.rrStatusIcon}
        data-state={captured ? "success" : closed ? "failed" : "pending"}
      >
        {captured ? (
          <CircleCheck size={28} aria-hidden="true" />
        ) : closed ? (
          <CircleX size={28} aria-hidden="true" />
        ) : reversed ? (
          <Info size={28} aria-hidden="true" />
        ) : (
          <Clock3 size={28} aria-hidden="true" />
        )}
      </span>
      <div aria-live="polite" aria-atomic="true">
        <h1>{heading}</h1>
        <p>{message}</p>
      </div>
      <StatusControls orderReference={status.order_reference} pending={pending} />
      {captured && citySlot && status.entity_slug && (
        <Link href={`/manage?listing=${status.entity_slug}#rr-owner-cities-title`}>
          View your cities
        </Link>
      )}
      {captured && topUp && status.entity_slug && (
        <Link href={`/manage?listing=${status.entity_slug}#realrank-index`}>
          View your Realrank Index
        </Link>
      )}
      {captured && status.opening_city && status.opening_city_slug && (
        <Link href={`/${status.opening_city_slug}`}>View the {status.opening_city} index</Link>
      )}
      {captured && !topUp && !citySlot && isCheckoutId(checkout) && (
        <form action={continueToOnboarding.bind(null, checkout)}>
          <Button variant="primary">Complete your profile</Button>
        </form>
      )}
      {closed && <ButtonLink href="/">Return to index</ButtonLink>}
      <Link
        className={styles.rrSupportLink}
        href={`/help?context=payment&checkout=${checkout}#rr-report-issue`}
      >
        Get payment help
      </Link>
    </section>
  );
}
