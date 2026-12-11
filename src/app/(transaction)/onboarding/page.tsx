import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";

import { PaymentSuccessBanner } from "@/features/payments/PaymentSuccessBanner";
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
    <div className={styles.rrOnboarding}>
      {session && <PaymentSuccessBanner payment={session} />}
      <section className={styles.rrPayment}>
        {session ? (
          <>
            {paidOtpProvider() ? (
              <OnboardingOtp hasCode={session.has_code} lastFour={session.last_four} />
            ) : (
              <>
                <h1>Complete your profile</h1>
                <p>SMS verification is temporarily unavailable.</p>
              </>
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
        {!session && <Link href="/help?context=account">Get help</Link>}
      </section>
    </div>
  );
}
