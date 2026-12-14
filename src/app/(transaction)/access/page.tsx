import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { OwnerSignIn } from "@/features/auth/OwnerSignIn";
import styles from "@/features/payments/Payment.module.css";
import { ownerCookie, readOwnerSession } from "@/server/auth/paid-onboarding";
import { isPaymentToken } from "@/server/payments/session-token";

import { availableOtpChannels } from "@/server/auth/otp-provider";

export const metadata: Metadata = { title: "Owner access" };

export default async function AccessPage() {
  const token = (await cookies()).get(ownerCookie)?.value;
  if (isPaymentToken(token) && (await readOwnerSession(token))) redirect("/manage");
  const channels = availableOtpChannels();
  return (
    <div className={styles.rrOnboarding}>
      <Link className={styles.rrBack} href="/">
        <ArrowLeft size={16} aria-hidden="true" /> Back to index
      </Link>
      <section className={styles.rrPayment}>
        {channels.length ? (
          <OwnerSignIn channels={channels} />
        ) : (
          <>
            <h1>Manage your entity</h1>
            <p>Mobile verification is temporarily unavailable.</p>
          </>
        )}
      </section>
    </div>
  );
}
