import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { OwnerSignIn } from "@/features/auth/OwnerSignIn";
import styles from "@/features/payments/Payment.module.css";
import { ownerCookie, paidOtpProvider, readOwnerSession } from "@/server/auth/paid-onboarding";
import { isPaymentToken } from "@/server/payments/session-token";

export const metadata: Metadata = { title: "Owner access" };

export default async function AccessPage() {
  const token = (await cookies()).get(ownerCookie)?.value;
  if (isPaymentToken(token) && (await readOwnerSession(token))) redirect("/manage");
  return (
    <section className={styles.rrPayment}>
      <h1>Manage your Realrank profile</h1>
      {paidOtpProvider() ? <OwnerSignIn /> : <p>SMS sign-in is temporarily unavailable.</p>}
    </section>
  );
}
