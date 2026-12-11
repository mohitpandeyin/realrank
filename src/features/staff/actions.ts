"use server";

import { sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  staffAccount,
  staffAccessRequestMessage,
  staffAuthRequest,
  staffCookie,
  staffIdentity,
  staffTokenSchema,
  uuid,
} from "@/server/auth/staff";
import { getDatabase } from "@/server/db/client";

export type StaffAccessState = {
  error?: string;
  notice?: string;
  factorId?: string;
  secret?: string;
};

async function saveSession(token: string) {
  (await cookies()).set(staffCookie, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 900,
    secure: process.env.NODE_ENV === "production",
  });
}

export async function signInStaff(
  _state: StaffAccessState,
  form: FormData,
): Promise<StaffAccessState> {
  const email = z.email().safeParse(form.get("email"));
  const password = form.get("password");
  if (!email.success || typeof password !== "string" || !password || password.length > 256) {
    return { error: "Enter your work email and password." };
  }

  const session = await staffAuthRequest(
    "/token?grant_type=password",
    staffTokenSchema,
    undefined,
    { email: email.data, password },
  );
  const identity = session ? await staffIdentity(session.access_token) : null;
  if (!identity || !session)
    return { error: "Sign-in failed. Check your details and confirm your email." };

  let account = await staffAccount(identity.id);
  if (!account) {
    await getDatabase().execute(sql`
      INSERT INTO staff_accounts (auth_user_id, email)
      VALUES (${identity.id}::uuid, ${identity.email}) ON CONFLICT (auth_user_id) DO NOTHING
    `);
    account = await staffAccount(identity.id);
  }
  if (account?.status !== "ACTIVE") {
    if (account?.status === "DISABLED")
      return { notice: "Your staff access is unavailable. Contact an administrator." };
    const request = account ? await staffAccessRequestMessage(account.id) : null;
    return {
      notice: request
        ? "An administrator requested information: " + request
        : "An administrator must approve your staff access.",
    };
  }

  const factor = identity.factors?.find(
    ({ status, factor_type }) => status === "verified" && factor_type === "totp",
  );
  await saveSession(session.access_token);
  if (factor) return { factorId: factor.id };

  const enrollment = await staffAuthRequest(
    "/factors",
    z.object({ id: uuid, totp: z.object({ secret: z.string() }) }),
    session.access_token,
    { factor_type: "totp", issuer: "Realrank" },
  );
  return enrollment
    ? { factorId: enrollment.id, secret: enrollment.totp.secret }
    : { error: "Couldn’t set up your authenticator. Please try again." };
}

export async function verifyStaff(
  state: StaffAccessState,
  form: FormData,
): Promise<StaffAccessState> {
  const token = (await cookies()).get(staffCookie)?.value;
  const factor = uuid.safeParse(state.factorId);
  const code = form.get("code");
  if (!token || !factor.success || typeof code !== "string" || !/^\d{6}$/.test(code)) {
    return { ...state, error: "Enter the six-digit code from your authenticator." };
  }

  const path = `/factors/${factor.data}`;
  const challenge = await staffAuthRequest(`${path}/challenge`, z.object({ id: uuid }), token, {});
  const next = challenge
    ? await staffAuthRequest(`${path}/verify`, staffTokenSchema, token, {
        challenge_id: challenge.id,
        code,
      })
    : null;
  const identity = next ? await staffIdentity(next.access_token) : null;
  if (!next || identity?.aal !== "aal2")
    return { ...state, error: "Couldn’t verify the code. Try a fresh code." };
  await saveSession(next.access_token);
  redirect("/admin/support");
}

export async function signOutStaff() {
  const browser = await cookies();
  const token = browser.get(staffCookie)?.value;
  browser.delete(staffCookie);
  if (token) await staffAuthRequest("/logout?scope=local", z.unknown(), token, {});
  redirect("/admin/access");
}

export async function requestStaffAccess(
  _state: StaffAccessState,
  form: FormData,
): Promise<StaffAccessState> {
  const input = z
    .object({ email: z.email().max(254), password: z.string().min(12).max(128) })
    .safeParse({ email: form.get("email"), password: form.get("password") });
  if (!input.success)
    return { error: "Enter a work email and a password of at least 12 characters." };
  const registration = await staffAuthRequest("/signup", z.unknown(), undefined, input.data);
  return registration
    ? { notice: "Confirm your email, then sign in to send your request for approval." }
    : { error: "Couldn’t start registration. Try signing in if you already requested access." };
}
