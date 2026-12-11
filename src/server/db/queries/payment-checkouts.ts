import "server-only";

import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";

import type { PaymentGateway } from "@/server/payments/types";

import { getDatabase } from "../client";

export type NewEntityCheckoutInput = Readonly<{
  citySlug: string;
  entityName: string;
  contactPhoneE164: string;
  amountRupees: bigint;
  statusTokenHash: string;
  requestCityOpening?: boolean;
}>;

export type NewEntityCheckout = Readonly<{
  checkoutId: string;
  orderId: string;
  amountPaise: number;
  currency: "INR";
  estimatedPosition: number;
  expiresAt: string;
}>;

type CheckoutQuoteRow = {
  city_id: string;
  city_name: string;
  estimated_position: string | number;
  top_total_paise: string | bigint;
  expires_at: string | Date;
};

export async function createNewEntityCheckout(
  input: NewEntityCheckoutInput,
  gateway: PaymentGateway,
): Promise<NewEntityCheckout | null> {
  const amountPaise = input.amountRupees * 100n;
  const checkoutId = randomUUID();
  const lineItemId = randomUUID();
  const idempotencyKey = `listing-entry:${checkoutId}`;

  const quoteResult = await getDatabase().transaction(async (transaction) => {
    const eligible = await transaction.execute(sql`
      SELECT 1 FROM cities WHERE slug = ${input.citySlug} AND source_active AND catalog_status = 'AVAILABLE' FOR SHARE
    `);
    if (!eligible.rows.length) return null;
    const result = await transaction.execute<CheckoutQuoteRow>(sql`
      SELECT
        cities.id AS city_id,
        cities.canonical_name AS city_name,
        1 + count(rankings.entity_id) FILTER (
          WHERE rankings.shared_total_ranking_credit_paise >= ${amountPaise}
        ) AS estimated_position,
        COALESCE(max(rankings.shared_total_ranking_credit_paise), 0) AS top_total_paise,
        now() + interval '2 minutes' AS expires_at
      FROM cities
      LEFT JOIN public_city_rankings rankings ON rankings.city_id = cities.id
      WHERE cities.slug = ${input.citySlug}
        AND (cities.realrank_status = 'LIVE' OR (
          ${Boolean(input.requestCityOpening)} AND cities.realrank_status IN ('UNOPENED', 'EMPTY')
        ))
      GROUP BY cities.id
    `);
    const quote = result.rows[0];
    if (!quote) return null;

    await transaction.execute(sql`
      INSERT INTO pending_checkouts (
        id, requested_entity_name, requested_contact_phone_e164, requested_city_id,
        intent, status, idempotency_key, expires_at, status_token_hash, city_opening_requested
      ) VALUES (
        ${checkoutId}::uuid, ${input.entityName}, ${input.contactPhoneE164}, ${quote.city_id}::uuid,
        'NEW_ENTITY', 'CREATED', ${idempotencyKey}, ${quote.expires_at}::timestamptz,
        ${input.statusTokenHash}, ${Boolean(input.requestCityOpening)}
      )
    `);

    await transaction.execute(sql`
      INSERT INTO pending_checkout_line_items (
        id, pending_checkout_id, purpose, requested_city_id, target_position,
        quoted_competitor_total_paise, amount_paise, quote_expires_at
      ) VALUES (
        ${lineItemId}::uuid, ${checkoutId}::uuid, 'RANK_CONTRIBUTION', ${quote.city_id}::uuid,
        ${Number(quote.estimated_position)}, ${BigInt(quote.top_total_paise)}, ${amountPaise},
        ${quote.expires_at}::timestamptz
      )
    `);

    return quote;
  });

  if (!quoteResult) return null;

  return issueGatewayOrder(checkoutId, null, "NEW_ENTITY", amountPaise, quoteResult, gateway);
}

async function issueGatewayOrder(
  checkoutId: string,
  entityId: string | null,
  intent: "NEW_ENTITY" | "RANK_TOP_UP" | "CITY_SLOT_PURCHASE",
  amountPaise: bigint,
  quoteResult: CheckoutQuoteRow,
  gateway: PaymentGateway,
): Promise<NewEntityCheckout> {
  const order = await gateway.createOrder({
    amountPaise,
    currency: "INR",
    receipt: `rr_${checkoutId.replaceAll("-", "").slice(0, 32)}`,
    notes: {
      checkout_id: checkoutId,
      city: quoteResult.city_name,
      intent,
    },
  });

  await getDatabase().transaction(async (transaction) => {
    await transaction.execute(sql`
      INSERT INTO payments (
        id, pending_checkout_id, entity_id, gateway, gateway_order_id, currency, status, refund_state
      ) VALUES (
        ${randomUUID()}::uuid, ${checkoutId}::uuid, ${entityId}::uuid, 'RAZORPAY', ${order.id}, 'INR',
        'ORDER_CREATED', 'NONE'
      )
    `);
    await transaction.execute(sql`
      UPDATE pending_checkouts
      SET status = 'ORDERED', updated_at = now()
      WHERE id = ${checkoutId}::uuid AND status = 'CREATED'
    `);
  });

  const expiresAt =
    quoteResult.expires_at instanceof Date
      ? quoteResult.expires_at.toISOString()
      : quoteResult.expires_at;

  return {
    checkoutId,
    orderId: order.id,
    amountPaise: Number(order.amountPaise),
    currency: order.currency,
    estimatedPosition: Number(quoteResult.estimated_position),
    expiresAt,
  };
}

export async function createOwnerTopUp(
  input: {
    ownerId: string;
    entityId: string;
    citySlug: string;
    amountRupees: bigint;
    statusTokenHash: string;
    claimFirst: boolean;
  },
  gateway: PaymentGateway,
): Promise<{ error: string } | { checkout: NewEntityCheckout }> {
  if (input.amountRupees < 10n || input.amountRupees > 999_999_999n)
    return { error: "Enter a valid Rank Amount of at least ₹10." };
  const amountPaise = input.amountRupees * 100n;
  const checkoutId = randomUUID();
  const result = await getDatabase().transaction(async (tx) => {
    const entity = (
      await tx.execute<{ name: string; phone: string; total: string }>(sql`
      SELECT public_name AS name, contact_phone_e164 AS phone, shared_total_ranking_credit_paise AS total
      FROM entities WHERE id = ${input.entityId}::uuid AND owner_account_id = ${input.ownerId}::uuid
        AND publication_status = 'PUBLISHED' AND moderation_status = 'APPROVED' FOR UPDATE
    `)
    ).rows[0];
    if (!entity) return { error: "This listing is no longer available to top up." } as const;
    const projectedTotal = BigInt(entity.total) + amountPaise;
    const quote = (
      await tx.execute<CheckoutQuoteRow>(sql`
      SELECT c.id AS city_id, c.canonical_name AS city_name,
             1 + (SELECT count(*) FROM public_city_rankings r WHERE r.city_id = c.id
                  AND r.entity_id <> ${input.entityId}::uuid
                  AND r.shared_total_ranking_credit_paise >= ${projectedTotal}) AS estimated_position,
             COALESCE((SELECT max(r.shared_total_ranking_credit_paise) FROM public_city_rankings r WHERE r.city_id = c.id
                  AND r.entity_id <> ${input.entityId}::uuid), 0) AS top_total_paise,
             now() + interval '2 minutes' AS expires_at
      FROM cities c JOIN city_listings l ON l.city_id = c.id
      WHERE c.slug = ${input.citySlug} AND c.realrank_status = 'LIVE'
        AND l.entity_id = ${input.entityId}::uuid AND l.unassigned_at IS NULL AND l.publication_status = 'PUBLISHED'
      FOR SHARE OF l
    `)
    ).rows[0];
    if (!quote) return { error: "Choose one of your active cities." } as const;
    if (input.claimFirst) {
      const difference = BigInt(quote.top_total_paise) - BigInt(entity.total);
      const minimum = difference >= 0n ? difference / 100n + 1n : 10n;
      if (input.amountRupees !== (minimum < 10n ? 10n : minimum))
        return {
          error: "The amount for first position has changed. Refresh and try again.",
        } as const;
    }
    await tx.execute(sql`
      INSERT INTO pending_checkouts (id, entity_id, requested_entity_name, requested_contact_phone_e164,
        requested_city_id, intent, status, idempotency_key, expires_at, status_token_hash)
      VALUES (${checkoutId}::uuid, ${input.entityId}::uuid, ${entity.name}, ${entity.phone},
        ${quote.city_id}::uuid, 'RANK_TOP_UP', 'CREATED', ${`rank-top-up:${checkoutId}`}, ${quote.expires_at}, ${input.statusTokenHash})
    `);
    await tx.execute(sql`
      INSERT INTO pending_checkout_line_items (pending_checkout_id, purpose, entity_id, requested_city_id,
          target_position, quoted_competitor_total_paise, amount_paise, quote_expires_at)
      VALUES (${checkoutId}::uuid, 'RANK_CONTRIBUTION', ${input.entityId}::uuid, ${quote.city_id}::uuid,
        ${Number(quote.estimated_position)}, ${BigInt(quote.top_total_paise)}, ${amountPaise}, ${quote.expires_at})
    `);
    return { quote } as const;
  });
  if ("error" in result) return { error: result.error! };
  return {
    checkout: await issueGatewayOrder(
      checkoutId,
      input.entityId,
      "RANK_TOP_UP",
      amountPaise,
      result.quote,
      gateway,
    ),
  };
}

export async function createCitySlotCheckout(
  input: {
    ownerId: string;
    entityId: string;
    cityId: string;
    feePaise: bigint;
    statusTokenHash: string;
  },
  gateway: PaymentGateway,
): Promise<{ error: string } | { checkout: NewEntityCheckout }> {
  if (input.feePaise < 100n || input.feePaise > 99_999_999_900n)
    return { error: "Paid city slots are unavailable." };
  const checkoutId = randomUUID();
  const result = await getDatabase().transaction(async (tx) => {
    const entity = (
      await tx.execute<{ name: string; phone: string }>(sql`
      SELECT public_name AS name, contact_phone_e164 AS phone FROM entities
      WHERE id = ${input.entityId}::uuid AND owner_account_id = ${input.ownerId}::uuid
        AND publication_status = 'PUBLISHED' AND moderation_status = 'APPROVED' FOR UPDATE
    `)
    ).rows[0];
    if (!entity)
      return { error: "This listing is no longer eligible to buy a city slot." } as const;
    const capacity = (
      await tx.execute<{ used: number; vacant_paid: boolean }>(sql`
      SELECT count(*) FILTER (WHERE s.entitlement_source = 'INCLUDED' AND l.id IS NOT NULL)::int AS used,
             COALESCE(bool_or(s.entitlement_source = 'PAID' AND l.id IS NULL), false) AS vacant_paid
      FROM city_slots s LEFT JOIN city_listings l ON l.city_slot_id = s.id AND l.unassigned_at IS NULL
      WHERE s.entity_id = ${input.entityId}::uuid
    `)
    ).rows[0];
    if (capacity.used < 3 || capacity.vacant_paid)
      return { error: "Use your available city slot before buying another." } as const;

    const quote = (
      await tx.execute<CheckoutQuoteRow>(sql`
      SELECT c.id AS city_id, c.canonical_name AS city_name, 0 AS estimated_position,
             0 AS top_total_paise, now() + interval '2 minutes' AS expires_at
      FROM cities c WHERE c.id = ${input.cityId}::uuid AND c.catalog_status = 'AVAILABLE'
        AND c.source_active AND c.realrank_status = 'LIVE'
        AND NOT EXISTS (SELECT 1 FROM city_listings l WHERE l.city_id = c.id
          AND l.entity_id = ${input.entityId}::uuid AND l.unassigned_at IS NULL)
      FOR SHARE OF c
    `)
    ).rows[0];
    if (!quote) return { error: "Choose a live city you haven’t added." } as const;
    const existing = await tx.execute(sql`
      SELECT id FROM pending_checkouts WHERE entity_id = ${input.entityId}::uuid
        AND requested_city_id = ${input.cityId}::uuid AND intent = 'CITY_SLOT_PURCHASE'
        AND status IN ('CREATED','ORDERED','PAYMENT_PENDING') AND expires_at > now()
    `);
    if (existing.rows.length)
      return { error: "A checkout for this city is already open." } as const;

    await tx.execute(sql`
      INSERT INTO pending_checkouts (id, entity_id, requested_entity_name, requested_contact_phone_e164,
        requested_city_id, intent, status, idempotency_key, expires_at, status_token_hash)
      VALUES (${checkoutId}::uuid, ${input.entityId}::uuid, ${entity.name}, ${entity.phone},
        ${quote.city_id}::uuid, 'CITY_SLOT_PURCHASE', 'CREATED', ${`city-slot:${checkoutId}`}, ${quote.expires_at}, ${input.statusTokenHash})
    `);
    await tx.execute(sql`
      INSERT INTO pending_checkout_line_items (pending_checkout_id, purpose, entity_id, requested_city_id, amount_paise, quote_expires_at)
      VALUES (${checkoutId}::uuid, 'CITY_SLOT_PURCHASE', ${input.entityId}::uuid, ${quote.city_id}::uuid, ${input.feePaise}, ${quote.expires_at})
    `);
    return { quote } as const;
  });
  if (result.error) return { error: result.error };
  return {
    checkout: await issueGatewayOrder(
      checkoutId,
      input.entityId,
      "CITY_SLOT_PURCHASE",
      input.feePaise,
      result.quote!,
      gateway,
    ),
  };
}
