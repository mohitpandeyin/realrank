"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { issueOnboardingSession } from "@/server/payments/payment-status";
import {
  checkoutCookie,
  isCheckoutId,
  isPaymentToken,
  onboardingCookie,
} from "@/server/payments/session-token";

export async function continueToOnboarding(checkoutId: string) {
  if (!isCheckoutId(checkoutId)) redirect("/payment/status");
  const jar = await cookies();
  const token = jar.get(checkoutCookie(checkoutId))?.value;
  if (!isPaymentToken(token)) redirect("/payment/status");

  const session = await issueOnboardingSession(checkoutId, token);
  if (session) {
    jar.set(onboardingCookie, session.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/onboarding",
      expires: session.expiresAt,
    });
  }
  redirect("/onboarding");
}
