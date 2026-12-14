import "server-only";

import { sql } from "drizzle-orm";

import { otpProviderFor, readOtpRequest, storedOtpRequest, verifyStoredOtp } from "./otp-provider";
import { otpChannelName, type OtpChannel } from "@/features/auth/otp-channels";
import { getDatabase } from "@/server/db/client";
import { makePaymentToken, tokenDigest } from "@/server/payments/session-token";

export const ownerCookie = "rr_owner";

function eligible(token: string) {
  return sql`s.token_hash = ${tokenDigest(token)}
    AND s.status = 'ACTIVE' AND s.expires_at > now()
    AND EXISTS (SELECT 1 FROM payments p WHERE p.id = s.payment_id
      AND p.status = 'CAPTURED' AND p.entity_id = s.entity_id)
    AND EXISTS (SELECT 1 FROM entities e WHERE e.id = s.entity_id
      AND e.owner_account_id IS NULL)`;
}

export async function sendPaidOtp(token: string, channel: OtpChannel = "sms") {
  const provider = otpProviderFor(channel);
  if (!provider) return `${otpChannelName(channel)} verification is temporarily unavailable.`;
  const db = getDatabase();

  const challenge = await db.transaction(async (tx) => {
    const session = await tx.execute<{ phone_e164: string }>(sql`
      SELECT s.phone_e164 FROM payment_success_sessions s WHERE ${eligible(token)}
    `);
    const phone = session.rows[0]?.phone_e164;
    if (!phone) return null;
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${phone}, 0))`);
    const reservation = await tx.execute<{
      id: string;
      otp_send_count: number;
      otp_request_id: string | null;
    }>(sql`
      UPDATE payment_success_sessions s
      SET otp_send_count = otp_send_count + 1, otp_last_sent_at = now()
      WHERE ${eligible(token)} AND s.otp_send_count < 3 AND s.otp_verify_count < 5
        AND NOT EXISTS (SELECT 1 FROM payment_success_sessions recent
          WHERE recent.phone_e164 = s.phone_e164
            AND recent.otp_last_sent_at > now() - interval '60 seconds')
        AND 5 > (SELECT coalesce(sum(recent.otp_send_count), 0)
          FROM payment_success_sessions recent WHERE recent.phone_e164 = s.phone_e164
            AND recent.otp_last_sent_at > now() - interval '1 hour')
      RETURNING s.id, s.otp_send_count, s.otp_request_id
    `);
    return reservation.rows[0] ? { ...reservation.rows[0], phone } : null;
  });

  if (!challenge)
    return "Please wait before requesting another code. If the limit is reached, get help.";
  try {
    const existing = challenge.otp_request_id ? readOtpRequest(challenge.otp_request_id) : null;
    if (existing?.channel === channel) {
      await provider.resend(existing.requestId);
    } else {
      const requestId = storedOtpRequest(channel, await provider.send(challenge.phone));
      const stored = await db.execute(sql`
        UPDATE payment_success_sessions s SET otp_request_id = ${requestId}
        WHERE ${eligible(token)} AND s.id = ${challenge.id}::uuid
          AND s.otp_send_count = ${challenge.otp_send_count}
        RETURNING s.id
      `);
      if (!stored.rows.length) return "Your verification session has expired.";
    }
    return `Code sent by ${otpChannelName(channel)}.`;
  } catch {
    return "We couldn’t send a code. Try again in a minute.";
  }
}

export async function verifyPaidOtp(token: string, code: string) {
  if (!/^(?:\d{4}|\d{6})$/.test(code)) return null;
  const db = getDatabase();
  const attempt = await db.execute<{ id: string; phone_e164: string; otp_request_id: string }>(sql`
    UPDATE payment_success_sessions s SET otp_verify_count = otp_verify_count + 1
    WHERE ${eligible(token)} AND s.otp_request_id IS NOT NULL AND s.otp_verify_count < 5
    RETURNING s.id, s.phone_e164, s.otp_request_id
  `);
  const challenge = attempt.rows[0];
  if (
    !challenge ||
    !(await verifyStoredOtp(challenge.otp_request_id, code, challenge.phone_e164))
  ) {
    return null;
  }

  const ownerToken = makePaymentToken();
  const expiresAt = new Date(Date.now() + 7 * 86400_000);
  return db.transaction(async (tx) => {
    const locked = await tx.execute<{ entity_id: string; phone_e164: string }>(sql`
      SELECT s.entity_id, s.phone_e164 FROM payment_success_sessions s
      JOIN entities e ON e.id = s.entity_id JOIN payments p ON p.id = s.payment_id
      WHERE ${eligible(token)} AND s.id = ${challenge.id}::uuid
        AND s.otp_request_id = ${challenge.otp_request_id}
        AND e.owner_account_id IS NULL AND p.status = 'CAPTURED'
      FOR UPDATE OF s, e, p
    `);
    const session = locked.rows[0];
    if (!session) return null;
    const owner = await tx.execute<{ id: string }>(sql`
      INSERT INTO owner_accounts (verified_phone_e164, phone_verified_at)
      VALUES (${session.phone_e164}, now())
      ON CONFLICT (verified_phone_e164) DO UPDATE SET phone_verified_at = now()
      WHERE owner_accounts.account_status = 'ACTIVE'
      RETURNING id
    `);
    const ownerId = owner.rows[0]?.id;
    if (!ownerId) return null;
    await tx.execute(sql`
      UPDATE entities SET owner_account_id = ${ownerId}::uuid,
        contact_phone_verified_at = CASE WHEN contact_phone_e164 = ${session.phone_e164}
          THEN now() ELSE contact_phone_verified_at END
      WHERE id = ${session.entity_id}::uuid
    `);
    await tx.execute(sql`
      UPDATE payment_success_sessions SET status = 'CONSUMED', consumed_at = now(), otp_request_id = NULL
      WHERE id = ${challenge.id}::uuid
    `);
    await tx.execute(sql`
      INSERT INTO owner_sessions (token_hash, owner_account_id, expires_at)
      VALUES (${tokenDigest(ownerToken)}, ${ownerId}::uuid, ${expiresAt.toISOString()}::timestamptz)
    `);
    return { token: ownerToken, expiresAt };
  });
}

export async function readOwnerSession(token: string) {
  const result = await getDatabase().execute<{ id: string }>(sql`
    SELECT a.id FROM owner_sessions s JOIN owner_accounts a ON a.id = s.owner_account_id
    WHERE s.token_hash = ${tokenDigest(token)} AND s.expires_at > now() AND a.account_status = 'ACTIVE'
  `);
  return result.rows[0] ?? null;
}

export async function revokeOwnerSession(token: string) {
  await getDatabase().execute(
    sql`DELETE FROM owner_sessions WHERE token_hash = ${tokenDigest(token)}`,
  );
}
