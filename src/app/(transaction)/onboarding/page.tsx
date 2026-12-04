import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";

import { OnboardingOtp } from "@/features/payments/OnboardingOtp";
import { paidOtpProvider } from "@/server/auth/paid-onboarding";

import styles from "@/features/payments/Payment.module.css";
import { readOnboardingSession } from "@/server/payments/payment-status";
import { isPaymentToken, onboardingCookie } from "@/server/payments/session-token";

export const metadata: Metadata = { title: "Complete your profile" };

export default async function OnboardingPage() {
  const token = (await cookies()).get(onboardingCookie)?.value;
  const session = isPaymentToken(token) ? await readOnboardingSession(token) : null;

  return (
    <section className={styles.rrPayment}>
      {session ? (
        <>
          <p role="status">
            Payment successful — {session.public_name} · {session.city_name}
            {session.position ? ` #${session.position}` : ""}
          </p>
          <h1>Complete your profile</h1>
          <p>To manage this listing, verify the mobile number ending in {session.last_four}.</p>
          {paidOtpProvider() ? (
            <OnboardingOtp hasCode={session.has_code} />
          ) : (
            <p>SMS verification is temporarily unavailable.</p>
          )}
        </>
      ) : (
        <>
          <h1>Verification session unavailable</h1>
          <p>
            Open this step from your confirmed payment. If you still need access to the listing,
            contact support.
          </p>
        </>
      )}
      <Link href="/help">Get help</Link>
    </section>
  );
}
