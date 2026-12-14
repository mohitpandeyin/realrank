import "server-only";

import { sql } from "drizzle-orm";

import { getDatabase } from "@/server/db/client";

import { tokenDigest } from "./session-token";

export async function readPaymentStatus(checkoutId: string, token: string) {
  const result = await getDatabase().execute<{
    checkout_status: string;
    payment_status: string;
    order_reference: string;
    intent: string;
    entity_slug: string | null;
    opening_city: string | null;
    opening_city_slug: string | null;
  }>(sql`
    SELECT c.status AS checkout_status, p.status AS payment_status,
           p.gateway_order_id AS order_reference, c.intent, e.public_slug AS entity_slug,
           CASE WHEN c.city_opening_requested AND city.realrank_status = 'LIVE' THEN city.canonical_name END AS opening_city,
           CASE WHEN c.city_opening_requested AND city.realrank_status = 'LIVE' THEN city.slug END AS opening_city_slug
    FROM pending_checkouts c
    JOIN payments p ON p.pending_checkout_id = c.id
    LEFT JOIN entities e ON e.id = p.entity_id
    LEFT JOIN cities city ON city.id = c.requested_city_id
    WHERE c.id = ${checkoutId}::uuid AND c.status_token_hash = ${tokenDigest(token)}
      AND c.created_at > now() - interval '24 hours'
  `);
  return result.rows[0] ?? null;
}

export async function issueOnboardingSession(checkoutId: string, checkoutToken: string) {
  // Derive a distinct credential so repeated clicks cannot invalidate a valid session.
  const token = Buffer.from(tokenDigest(`onboarding:${checkoutToken}`), "hex").toString(
    "base64url",
  );
  const hash = tokenDigest(token);

  return getDatabase().transaction(async (transaction) => {
    const payment = await transaction.execute<{ id: string; entity_id: string; phone: string }>(sql`
      SELECT p.id, p.entity_id, c.requested_contact_phone_e164 AS phone
      FROM pending_checkouts c JOIN payments p ON p.pending_checkout_id = c.id
      JOIN entities e ON e.id = p.entity_id
      WHERE c.id = ${checkoutId}::uuid AND c.status_token_hash = ${tokenDigest(checkoutToken)}
        AND c.created_at > now() - interval '24 hours' AND c.intent = 'NEW_ENTITY'
        AND c.status = 'CAPTURED' AND p.status = 'CAPTURED' AND p.entity_id = c.entity_id
        AND c.requested_contact_phone_e164 IS NOT NULL AND e.owner_account_id IS NULL
      FOR UPDATE OF p
    `);
    const row = payment.rows[0];
    if (!row) return null;

    await transaction.execute(sql`
      INSERT INTO payment_success_sessions (payment_id, entity_id, phone_e164, token_hash, expires_at)
      VALUES (${row.id}::uuid, ${row.entity_id}::uuid, ${row.phone}, ${hash}, now() + interval '15 minutes')
      ON CONFLICT DO NOTHING
    `);

    const session = await transaction.execute<{ expires_ms: number }>(sql`
      SELECT (extract(epoch FROM expires_at) * 1000)::double precision AS expires_ms
      FROM payment_success_sessions
      WHERE payment_id = ${row.id}::uuid AND token_hash = ${hash}
        AND status = 'ACTIVE' AND expires_at > now()
    `);
    return session.rows[0] ? { token, expiresAt: new Date(session.rows[0].expires_ms) } : null;
  });
}

export async function readOnboardingSession(token: string) {
  const result = await getDatabase().execute<{
    public_name: string;
    city_name: string;
    position: string | number | null;
    last_four: string;
    code_channel: "whatsapp" | "sms" | null;
  }>(sql`
    SELECT e.public_name, city.canonical_name AS city_name, r.position,
           right(s.phone_e164, 4) AS last_four,
           CASE WHEN s.otp_request_id LIKE 'whatsapp:%' THEN 'whatsapp'
                WHEN s.otp_request_id IS NOT NULL THEN 'sms' END AS code_channel
    FROM payment_success_sessions s
    JOIN entities e ON e.id = s.entity_id
    JOIN payments p ON p.id = s.payment_id AND p.entity_id = s.entity_id
    JOIN pending_checkouts c ON c.id = p.pending_checkout_id AND c.entity_id = s.entity_id
    JOIN cities city ON city.id = c.requested_city_id
    LEFT JOIN public_city_rankings r ON r.city_id = city.id AND r.entity_id = e.id
    WHERE s.token_hash = ${tokenDigest(token)} AND s.status = 'ACTIVE'
      AND s.expires_at > now() AND p.status = 'CAPTURED' AND e.owner_account_id IS NULL
  `);
  return result.rows[0] ?? null;
}

export async function readVerifiedOnboarding(token: string, ownerId: string) {
  const result = await getDatabase().execute<{
    public_name: string;
    slug: string;
    published: boolean;
    city_name: string;
    position: string | number | null;
  }>(sql`
    SELECT e.public_name, e.public_slug AS slug, city.canonical_name AS city_name, r.position,
           (e.publication_status = 'PUBLISHED' AND e.moderation_status = 'APPROVED') AS published
    FROM payment_success_sessions s
    JOIN entities e ON e.id = s.entity_id
    JOIN payments p ON p.id = s.payment_id AND p.entity_id = e.id
    JOIN pending_checkouts c ON c.id = p.pending_checkout_id AND c.entity_id = e.id
    JOIN cities city ON city.id = c.requested_city_id
    LEFT JOIN public_city_rankings r ON r.city_id = city.id AND r.entity_id = e.id
    WHERE s.token_hash = ${tokenDigest(token)} AND s.status = 'CONSUMED'
      AND s.consumed_at > now() - interval '15 minutes' AND p.status = 'CAPTURED'
      AND e.owner_account_id = ${ownerId}::uuid
  `);
  return result.rows[0] ?? null;
}
