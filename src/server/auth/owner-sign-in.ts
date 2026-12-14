import "server-only";

import { sql } from "drizzle-orm";
import { getDatabase } from "@/server/db/client";
import { makePaymentToken, tokenDigest } from "@/server/payments/session-token";
import { otpProviderFor, storedOtpRequest, verifyStoredOtp } from "./otp-provider";
import type { OtpChannel } from "@/features/auth/otp-channels";

export const signInCookie = "rr_owner_sign_in";

export async function startOwnerSignIn(
  phone: string,
  channel: OtpChannel = "sms",
  previousToken?: string,
) {
  const provider = otpProviderFor(channel);
  if (!provider) throw new Error("OTP provider unavailable");
  const db = getDatabase();
  const token = makePaymentToken();
  const hash = tokenDigest(token);
  const reserved = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${phone}, 0))`);
    const challenge = await tx.execute(sql`
      INSERT INTO owner_sign_in_challenges (token_hash, owner_account_id, phone_e164, expires_at)
      SELECT ${hash}, a.id, ${phone}, now() + interval '10 minutes'
      FROM owner_accounts a WHERE a.verified_phone_e164 = ${phone}
        AND a.phone_verified_at IS NOT NULL AND a.account_status = 'ACTIVE'
        AND NOT EXISTS (
          SELECT 1 FROM owner_sign_in_challenges c WHERE c.phone_e164 = ${phone}
            AND c.created_at > now() - interval '60 seconds'
        )
        AND 3 > (
          SELECT count(*) FROM owner_sign_in_challenges c WHERE c.phone_e164 = ${phone}
            AND c.created_at > now() - interval '1 hour'
        )
      RETURNING token_hash
    `);
    return challenge.rows.length > 0;
  });

  if (!reserved) return null;
  const requestId = storedOtpRequest(channel, await provider.send(phone));
  return db.transaction(async (tx) => {
    const active = await tx.execute(sql`
      UPDATE owner_sign_in_challenges SET provider_request_id = ${requestId}
      WHERE token_hash = ${hash} AND expires_at > now()
      RETURNING token_hash
    `);
    if (!active.rows.length) return null;
    // When this browser successfully requests another code, retire its earlier
    // challenge. Failed or throttled requests leave the still-valid code usable.
    if (previousToken) {
      await tx.execute(sql`
        UPDATE owner_sign_in_challenges
        SET expires_at = now(), provider_request_id = NULL
        WHERE token_hash = ${tokenDigest(previousToken)} AND phone_e164 = ${phone}
          AND token_hash <> ${hash} AND expires_at > now()
      `);
    }
    return token;
  });
}

export async function verifyOwnerSignIn(token: string, code: string) {
  if (!/^(?:\d{4}|\d{6})$/.test(code)) return null;
  const db = getDatabase();
  const hash = tokenDigest(token);
  const attempt = await db.execute<{ phone_e164: string; provider_request_id: string }>(sql`
    UPDATE owner_sign_in_challenges c SET attempts = attempts + 1
    FROM owner_accounts a
    WHERE c.token_hash = ${hash} AND c.expires_at > now()
      AND c.attempts < 5 AND c.provider_request_id IS NOT NULL
      AND a.id = c.owner_account_id AND a.account_status = 'ACTIVE'
      AND a.verified_phone_e164 = c.phone_e164 AND a.phone_verified_at IS NOT NULL
    RETURNING c.phone_e164, c.provider_request_id
  `);
  const challenge = attempt.rows[0];
  if (
    !challenge ||
    !(await verifyStoredOtp(challenge.provider_request_id, code, challenge.phone_e164))
  )
    return null;

  const ownerToken = makePaymentToken();
  const expiresAt = new Date(Date.now() + 7 * 86400_000);
  return db.transaction(async (tx) => {
    const current = await tx.execute<{ id: string }>(sql`
      SELECT a.id FROM owner_sign_in_challenges c JOIN owner_accounts a ON a.id = c.owner_account_id
      WHERE c.token_hash = ${hash} AND c.expires_at > now()
        AND c.provider_request_id = ${challenge.provider_request_id}
        AND a.account_status = 'ACTIVE' AND a.verified_phone_e164 = c.phone_e164
        AND a.phone_verified_at IS NOT NULL
      FOR UPDATE OF a, c
    `);
    const owner = current.rows[0];
    if (!owner) return null;
    await tx.execute(sql`
      UPDATE owner_sign_in_challenges SET expires_at = now(), provider_request_id = NULL
      WHERE token_hash = ${hash}
    `);
    await tx.execute(sql`
      INSERT INTO owner_sessions (token_hash, owner_account_id, expires_at)
      VALUES (${tokenDigest(ownerToken)}, ${owner.id}::uuid, ${expiresAt.toISOString()}::timestamptz)
    `);
    return { token: ownerToken, expiresAt };
  });
}
