import "server-only";

import { createHash, randomBytes } from "node:crypto";

export const onboardingCookie = "rr_payment_onboarding";

export function checkoutCookie(checkoutId: string) {
  return `rr_checkout_${checkoutId}`;
}

export function makePaymentToken() {
  return randomBytes(32).toString("base64url");
}

export function tokenDigest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function isPaymentToken(token: string | undefined): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);
}

export function isCheckoutId(id: unknown): id is string {
  return typeof id === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);
}
