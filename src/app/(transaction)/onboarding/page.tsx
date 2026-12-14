import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";

import { PaymentSuccessBanner } from "@/features/payments/PaymentSuccessBanner";
import { OnboardingOtp } from "@/features/payments/OnboardingOtp";
import { availableOtpChannels } from "@/server/auth/otp-provider";

import styles from "@/features/payments/Payment.module.css";
import { readOnboardingSession } from "@/server/payments/payment-status";
import { isPaymentToken, onboardingCookie } from "@/server/payments/session-token";

export const metadata: Metadata = { title: "Complete your profile" };

export default async function OnboardingPage() {
  const token = (await cookies()).get(onboardingCookie)?.value;
  const session = isPaymentToken(token) ? await readOnboardingSession(token) : null;

  const channels = availableOtpChannels();
  return (
    <div className={styles.rrOnboarding}>
      {session && <PaymentSuccessBanner payment={session} />}
      <section className={styles.rrPayment}>
        {session ? (
          <>
            {channels.length ? (
              <OnboardingOtp
                initialChannel={session.code_channel}
                channels={channels}
                lastFour={session.last_four}
              />
            ) : (
              <>
                <h1>Complete your profile</h1>
                <p>Mobile verification is temporarily unavailable.</p>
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
