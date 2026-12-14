import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { OwnerShell, PublicShell } from "@/components/navigation/Shells";
import { ownerCookie, readOwnerSession } from "@/server/auth/paid-onboarding";
import { readPaymentStatus } from "@/server/payments/payment-status";
import { checkoutCookie, isCheckoutId, isPaymentToken } from "@/server/payments/session-token";
import { IssueForm } from "@/features/support/IssueForm";
import { isIssueType, supportSource } from "@/features/support/options";
import styles from "@/features/support/Support.module.css";

export const metadata: Metadata = { title: "Help & Support" };

export default async function HelpPage({ searchParams }: PageProps<"/help">) {
  const { context, type, checkout, intent } = await searchParams;
  const source = supportSource(context);
  const browser = await cookies();
  const ownerToken = browser.get(ownerCookie)?.value;
  const owner =
    source === "owner" && isPaymentToken(ownerToken) ? await readOwnerSession(ownerToken) : null;
  const paymentToken = isCheckoutId(checkout)
    ? browser.get(checkoutCookie(checkout))?.value
    : undefined;
  const paymentCheckout =
    isCheckoutId(checkout) &&
    isPaymentToken(paymentToken) &&
    (await readPaymentStatus(checkout, paymentToken))
      ? checkout
      : undefined;
  const Shell = owner ? OwnerShell : PublicShell;
  const initialType = isIssueType(type) ? type : source === "payment" ? "payment" : undefined;
  return (
    <Shell>
      <div className={styles.page}>
        <header>
          <Link href={owner ? "/manage" : "/"} className={styles.back}>
            <ArrowLeft size={16} aria-hidden="true" /> {owner ? "Back to Profile" : "Back to index"}
          </Link>
          <h1>Help &amp; Support</h1>
          <p>Find an answer or tell us what went wrong.</p>
          <nav className={styles.jump} aria-label="Help and support sections">
            <a href="#rr-help-topics">Find an answer</a>
            <a href="#rr-report-issue">Report an issue</a>
          </nav>
        </header>

        <section className={styles.section} id="rr-help-topics">
          <h2>Get help</h2>
          <p>Choose the topic closest to what you need.</p>
          <div className={styles.topics}>
            <details open={source === "payment" && intent !== "report"}>
              <summary>Payment is pending or unconfirmed</summary>
              <p>
                If money may have been deducted, wait for confirmation before paying again. Include
                the order number if you report it.
              </p>
            </details>
            <details>
              <summary>How Rank total and positions work</summary>
              <p>
                Your Rank total is shared across your active cities. In each city, the highest total
                appears first.
              </p>
              <Link href="/ranking-policy">Read the Ranking Policy</Link>
            </details>
            <details>
              <summary>Manage a listing or public profile</summary>
              <p>Open My Profile to edit your description, social links or portfolio.</p>
              <Link href="/manage">Open My Profile</Link>
            </details>
            <details>
              <summary>Change cities or categories</summary>
              <p>
                Choose up to three categories under Edit profile. Manage cities from the Cities
                section.
              </p>
              <Link href="/manage">Open My Profile</Link>
            </details>
            <details>
              <summary>Phone verification or account access</summary>
              <p>
                Use the mobile number linked to your listing to receive a sign-in code via an
                available delivery option.
              </p>
              <Link href="/access">Sign in with your mobile number</Link>
            </details>
            <details>
              <summary>Contact an entity</summary>
              <p>Use Contact on the entity’s public profile to ask about a property.</p>
            </details>
          </div>
        </section>

        <section className={styles.section} id="rr-report-issue">
          <h2>Report an issue</h2>
          <IssueForm source={source} checkout={paymentCheckout} initialType={initialType} />
        </section>
      </div>
    </Shell>
  );
}
