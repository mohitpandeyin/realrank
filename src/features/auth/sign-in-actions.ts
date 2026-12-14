"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { signInCookie, startOwnerSignIn, verifyOwnerSignIn } from "@/server/auth/owner-sign-in";
import { ownerCookie, revokeOwnerSession } from "@/server/auth/paid-onboarding";
import { isPaymentToken, makePaymentToken } from "@/server/payments/session-token";

import { isOtpChannel, otpChannelName, type OtpChannel } from "./otp-channels";
import { otpProviderFor } from "@/server/auth/otp-provider";

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
} as const;

type SendState = { message?: string; phone?: string; channel?: OtpChannel };

export async function sendSignInCode(previous: SendState, formData: FormData): Promise<SendState> {
  const phone = formData.get("phone");
  const channel = formData.get("channel");
  if (!isOtpChannel(channel) || !otpProviderFor(channel))
    return { ...previous, message: "This delivery option is temporarily unavailable." };
  if (typeof phone !== "string" || !/^[6-9]\d{9}$/.test(phone))
    return { message: "Enter a valid 10-digit mobile number." };
  const jar = await cookies();
  const existing = jar.get(signInCookie)?.value;
  let challengeToken =
    previous.phone === phone && isPaymentToken(existing) ? existing : makePaymentToken();
  try {
    const token = await startOwnerSignIn(
      `+91${phone}`,
      channel,
      isPaymentToken(existing) ? existing : undefined,
    );
    if (token) challengeToken = token;
  } catch {
    // Return the same response for unknown accounts and provider failures.
  }
  jar.set(signInCookie, challengeToken, { ...cookieOptions, path: "/access", maxAge: 600 });
  return {
    phone,
    channel,
    message: `If this number is linked to an owner account, you can receive a code by ${otpChannelName(channel)}. Wait a minute before requesting another code.`,
  };
}

export async function completeSignIn(_previous: string, formData: FormData) {
  const jar = await cookies();
  const token = jar.get(signInCookie)?.value;
  const code = formData.get("code");
  const invalid = "We couldn’t verify this code. Check the code or request a new one.";
  if (!isPaymentToken(token) || typeof code !== "string") return invalid;
  const owner = await verifyOwnerSignIn(token, code).catch(() => null);
  if (!owner) return invalid;
  jar.set(signInCookie, "", { ...cookieOptions, path: "/access", maxAge: 0 });
  jar.set(ownerCookie, owner.token, { ...cookieOptions, path: "/", expires: owner.expiresAt });
  redirect("/manage");
}

export async function signOutOwner() {
  const jar = await cookies();
  const token = jar.get(ownerCookie)?.value;
  if (isPaymentToken(token)) await revokeOwnerSession(token);
  jar.delete(ownerCookie);
  redirect("/access");
}
