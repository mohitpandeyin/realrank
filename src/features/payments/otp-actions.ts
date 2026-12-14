"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { ownerCookie, sendPaidOtp, verifyPaidOtp } from "@/server/auth/paid-onboarding";
import { isPaymentToken, onboardingCookie } from "@/server/payments/session-token";

import { isOtpChannel, type OtpChannel } from "@/features/auth/otp-channels";

type SendState = { message?: string; channel?: OtpChannel };

export async function requestOnboardingCode(
  previous: SendState,
  formData: FormData,
): Promise<SendState> {
  const token = (await cookies()).get(onboardingCookie)?.value;
  const channel = formData.get("channel");
  if (!isPaymentToken(token))
    return { ...previous, message: "Your verification session has expired." };
  if (!isOtpChannel(channel)) return { ...previous, message: "Choose how to receive your code." };
  const message = await sendPaidOtp(token, channel).catch(
    () => "Verification is temporarily unavailable.",
  );
  return message.startsWith("Code sent by ") ? { channel, message } : { ...previous, message };
}

export async function verifyOnboardingCode(_previous: string, formData: FormData) {
  const jar = await cookies();
  const token = jar.get(onboardingCookie)?.value;
  if (!isPaymentToken(token)) return "Your verification session has expired.";
  const code = formData.get("code");
  if (typeof code !== "string" || !/^(?:\d{4}|\d{6})$/.test(code))
    return "Enter your verification code.";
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
