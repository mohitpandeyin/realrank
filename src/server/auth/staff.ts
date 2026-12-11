import "server-only";

import { sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { z } from "zod";

import { getDatabase } from "@/server/db/client";

export type StaffRole = "reviewer" | "finance" | "administrator";
export const staffCookie = "rr_staff_auth";
export const uuid = z.uuid();

const userSchema = z.object({
  id: uuid,
  email: z.email(),
  email_confirmed_at: z.string(),
  factors: z.array(z.object({ id: uuid, status: z.string(), factor_type: z.string() })).optional(),
});
export const staffTokenSchema = z.object({ access_token: z.string().min(1) });

export function staffAuthConfigured() {
  return (
    /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(process.env.STAFF_SUPABASE_URL ?? "") &&
    Boolean(process.env.STAFF_SUPABASE_PUBLISHABLE_KEY)
  );
}

export async function staffAuthRequest<T>(
  path: string,
  schema: z.ZodType<T>,
  token?: string,
  body?: object,
) {
  if (!staffAuthConfigured()) return null;
  try {
    const response = await fetch(`${process.env.STAFF_SUPABASE_URL}/auth/v1${path}`, {
      method: body ? "POST" : "GET",
      headers: {
        apikey: process.env.STAFF_SUPABASE_PUBLISHABLE_KEY!,
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(body && { "Content-Type": "application/json" }),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return null;
    const result = schema.safeParse(await response.json());
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export async function staffIdentity(token: string) {
  const user = await staffAuthRequest("/user", userSchema, token);
  if (!user) return null;

  // The provider has checked this exact token before its claims are used.
  const payload = z.object({
    sub: uuid,
    aal: z.enum(["aal1", "aal2"]),
    iat: z.number().int().positive(),
  });
  try {
    const claims = payload.parse(
      JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString()),
    );
    return claims.sub === user.id ? { ...user, aal: claims.aal, issuedAt: claims.iat } : null;
  } catch {
    return null;
  }
}

export async function staffAccount(authUserId: string, issuedAt?: number) {
  const result = await getDatabase().execute<{ id: string; role: StaffRole; status: string }>(sql`
    SELECT id, role, status FROM staff_accounts WHERE auth_user_id = ${authUserId}::uuid
      AND (${issuedAt ?? null}::bigint IS NULL OR session_valid_after IS NULL OR to_timestamp(${issuedAt ?? null}::bigint) >= session_valid_after)
  `);
  return result.rows[0] ?? null;
}

export async function staffAccessRequestMessage(staffId: string) {
  const result = await getDatabase().execute<{ action: string; reason: string | null }>(sql`
    SELECT action, reason FROM staff_access_decisions WHERE staff_id = ${staffId}::uuid ORDER BY created_at DESC,id DESC LIMIT 1
  `);
  const last = result.rows[0];
  return last?.action === "REQUEST_INFO" ? last.reason : null;
}

export async function readStaffSession() {
  const token = (await cookies()).get(staffCookie)?.value;
  const identity = token ? await staffIdentity(token) : null;
  if (identity?.aal !== "aal2" || !identity.factors?.some((factor) => factor.status === "verified"))
    return null;
  const account = await staffAccount(identity.id, identity.issuedAt);
  return account?.status === "ACTIVE" ? account : null;
}
