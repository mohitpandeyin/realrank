"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { ownerCookie, sendPaidOtp, verifyPaidOtp } from "@/server/auth/paid-onboarding";
import { isPaymentToken, onboardingCookie } from "@/server/payments/session-token";

export async function requestOnboardingCode() {
  const token = (await cookies()).get(onboardingCookie)?.value;
  if (!isPaymentToken(token)) return "Your verification session has expired.";
  return sendPaidOtp(token).catch(() => "SMS verification is temporarily unavailable.");
}

export async function verifyOnboardingCode(_previous: string, formData: FormData) {
  const jar = await cookies();
  const token = jar.get(onboardingCookie)?.value;
  if (!isPaymentToken(token)) return "Your verification session has expired.";
  const code = formData.get("code");
  if (typeof code !== "string" || !/^(?:\d{4}|\d{6})$/.test(code))
    return "Enter the code from your SMS.";
  let owner;
  try {
    owner = await verifyPaidOtp(token, code);
  } catch {
    return "We couldn’t complete verification. Try again or get help.";
  }
  if (!owner) return "This code could not be verified. Check the code or get help.";
  const secure = process.env.NODE_ENV === "production";
  jar.set(ownerCookie, owner.token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    expires: owner.expiresAt,
  });
  jar.set(onboardingCookie, token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/onboarding",
    maxAge: 900,
  });
  redirect("/onboarding/verified");
}
