import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";

import { ButtonLink } from "@/components/ui/Button";
import { PaymentSuccessBanner } from "@/features/payments/PaymentSuccessBanner";
import styles from "@/features/payments/Payment.module.css";
import { ownerCookie, readOwnerSession } from "@/server/auth/paid-onboarding";
import { readVerifiedOnboarding } from "@/server/payments/payment-status";
import { isPaymentToken, onboardingCookie } from "@/server/payments/session-token";

export const metadata: Metadata = { title: "Number verified" };

export default async function VerifiedOnboardingPage() {
  const jar = await cookies();
  const ownerToken = jar.get(ownerCookie)?.value;
  const checkoutToken = jar.get(onboardingCookie)?.value;
  const owner = isPaymentToken(ownerToken) ? await readOwnerSession(ownerToken) : null;
  if (!owner) redirect("/access");
  const payment = isPaymentToken(checkoutToken)
    ? await readVerifiedOnboarding(checkoutToken, owner.id)
    : null;
  if (!payment) redirect("/manage");

  return (
    <div className={styles.rrOnboarding}>
      <PaymentSuccessBanner payment={payment} />
      <section className={styles.rrVerifiedCard} aria-labelledby="rr-verified-heading">
        <span className={styles.rrVerifiedIcon}>
          <ShieldCheck aria-hidden="true" size={27} />
        </span>
        <h1 id="rr-verified-heading">Number verified</h1>
        <p>You can now manage {payment.public_name} and complete its public profile.</p>
        <div className={styles.rrVerifiedActions}>
          <ButtonLink variant="primary" href={`/manage?listing=${payment.slug}&open=profile`}>
            Complete profile
          </ButtonLink>
          {payment.published && (
            <ButtonLink href={`/entity/${payment.slug}`} target="_blank" rel="noopener">
              View public listing
            </ButtonLink>
          )}
        </div>
      </section>
    </div>
  );
}
