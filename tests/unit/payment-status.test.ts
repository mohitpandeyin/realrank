import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

import { startOwnerSignIn, verifyOwnerSignIn } from "@/server/auth/owner-sign-in";
import { readOwnerSession, sendPaidOtp, verifyPaidOtp } from "@/server/auth/paid-onboarding";
import { searchCityCatalog } from "@/server/db/queries/city-catalog";
import { getDatabase } from "@/server/db/client";
import { sql } from "drizzle-orm";
import { getOwnerPosition } from "@/server/db/queries/owner-position";
import type { PaymentGateway } from "@/server/payments/types";
import {
  createCitySlotCheckout,
  createNewEntityCheckout,
  createOwnerTopUp,
} from "@/server/db/queries/payment-checkouts";
import {
  issueOnboardingSession,
  readOnboardingSession,
  readPaymentStatus,
  readVerifiedOnboarding,
} from "@/server/payments/payment-status";
import { processRazorpayWebhook } from "@/server/payments/razorpay-webhook";
import {
  ownerProfiles,
  profileCategories,
  publicProfile,
  saveOwnerProfile,
} from "@/server/db/queries/profiles";
import { makePaymentToken, tokenDigest } from "@/server/payments/session-token";

describe.skipIf(process.env.RR_TEST_PAYMENT_DB !== "1")(
  "payment status against a disposable seeded database",
  () => {
    it("only returns recognized, active catalog entries for city selection", async () => {
      const db = getDatabase();
      await db.execute(sql`
        INSERT INTO city_aliases (city_id, alias, normalized_alias, alias_type)
        SELECT id, 'QA Avantika', 'qa avantika', 'FORMER_NAME' FROM cities WHERE slug = 'ujjain'
      `);
      await expect(searchCityCatalog("  QA Avantika ")).resolves.toEqual([
        expect.objectContaining({ slug: "ujjain", state: "Madhya Pradesh", status: "UNOPENED" }),
      ]);
      await expect(searchCityCatalog("Bhopal, Madhya Pradesh")).resolves.toEqual([
        expect.objectContaining({ slug: "bhopal", status: "LIVE" }),
      ]);
      await expect(searchCityCatalog("%_")).resolves.toEqual([]);
      await db.execute(sql`UPDATE cities SET catalog_status = 'REVIEW' WHERE slug = 'ujjain'`);
      try {
        await expect(searchCityCatalog("QA Avantika")).resolves.toEqual([]);
      } finally {
        await db.execute(sql`UPDATE cities SET catalog_status = 'AVAILABLE' WHERE slug = 'ujjain'`);
      }
    });

    it("opens an eligible city atomically after its first captured Rank payment", async () => {
      const token = makePaymentToken();
      const orderId = `order_${randomUUID()}`;
      const gateway: PaymentGateway = {
        createOrder: vi.fn<PaymentGateway["createOrder"]>(async (order) => ({
          id: orderId,
          status: "created",
          currency: order.currency,
          amountPaise: order.amountPaise,
        })),
      };
      const entry = {
        citySlug: "ujjain",
        entityName: "Ujjain activation fixture",
        contactPhoneE164: "+919999999990",
        amountRupees: 10n,
        statusTokenHash: tokenDigest(token),
      };
      await expect(createNewEntityCheckout(entry, gateway)).resolves.toBeNull();
      await expect(
        createNewEntityCheckout(
          { ...entry, citySlug: "unknown-qa-city", requestCityOpening: true },
          gateway,
        ),
      ).resolves.toBeNull();
      const checkout = await createNewEntityCheckout(
        { ...entry, requestCityOpening: true },
        gateway,
      );
      if (!checkout) throw new Error("Missing city-opening checkout");
      await expect(searchCityCatalog("Ujjain")).resolves.toEqual([
        expect.objectContaining({ status: "UNOPENED" }),
      ]);
      const capture = {
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: `pay_${randomUUID()}`,
              order_id: orderId,
              amount: 1000,
              currency: "INR",
              status: "captured",
              captured: true,
            },
          },
        },
      };
      await processRazorpayWebhook(randomUUID(), capture);
      await processRazorpayWebhook(randomUUID(), capture);
      const status = await readPaymentStatus(checkout.checkoutId, token);
      expect(status).toMatchObject({
        checkout_status: "CAPTURED",
        opening_city: "Ujjain",
        opening_city_slug: "ujjain",
      });
      await expect(searchCityCatalog("Ujjain")).resolves.toEqual([
        expect.objectContaining({ status: "LIVE" }),
      ]);
      const entries = await getDatabase().execute(sql`SELECT r.position FROM public_city_rankings r
        JOIN cities c ON c.id = r.city_id WHERE c.slug = 'ujjain'`);
      expect(entries.rows).toEqual([{ position: "1" }]);
      await expect(issueOnboardingSession(checkout.checkoutId, token)).resolves.toBeTruthy();
    });

    it("credits an existing owner exactly once and never starts onboarding", async () => {
      const db = getDatabase();
      const ownerId = "00000000-0000-4000-8000-000000000001";
      const entityId = "20000000-0000-4000-8000-000000000001";
      const token = makePaymentToken();
      const orderId = `order_${randomUUID()}`;
      const gateway: PaymentGateway = {
        createOrder: vi.fn<PaymentGateway["createOrder"]>(async (order) => ({
          id: orderId,
          status: "created",
          currency: order.currency,
          amountPaise: order.amountPaise,
        })),
      };
      const input = {
        ownerId,
        entityId,
        amountRupees: 10n,
        statusTokenHash: tokenDigest(token),
        claimFirst: false,
      };
      await expect(
        createOwnerTopUp({ ...input, ownerId: randomUUID() }, gateway),
      ).resolves.toHaveProperty("error");
      await expect(
        createOwnerTopUp({ ...input, claimFirst: true }, gateway),
      ).resolves.toMatchObject({ error: expect.stringMatching(/changed/) });
      expect(gateway.createOrder).not.toHaveBeenCalled();
      const before = await getOwnerPosition(ownerId, entityId);
      const result = await createOwnerTopUp(input, gateway);
      if (!("checkout" in result)) throw new Error(result.error);
      const checkout = result.checkout;
      expect(checkout.estimatedPosition).toBeNull();
      expect(gateway.createOrder).toHaveBeenCalledWith(
        expect.objectContaining({
          notes: { checkout_id: checkout.checkoutId, intent: "RANK_TOP_UP" },
        }),
      );
      expect(await getOwnerPosition(ownerId, entityId)).toEqual(before);
      const payload = {
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: `pay_${randomUUID()}`,
              order_id: orderId,
              amount: 1000,
              currency: "INR",
              status: "captured",
              captured: true,
            },
          },
        },
      };
      const eventId = randomUUID();
      await processRazorpayWebhook(eventId, payload);
      await expect(processRazorpayWebhook(eventId, payload)).resolves.toMatchObject({
        status: "duplicate",
      });
      await processRazorpayWebhook(randomUUID(), payload);
      const after = await getOwnerPosition(ownerId, entityId);
      expect(BigInt(after.total)).toBe(BigInt(before.total) + 1000n);
      expect(after.cities.map(({ slug }) => slug)).toEqual(before.cities.map(({ slug }) => slug));
      const credits = await db.execute(sql`
        SELECT c.requested_city_id AS checkout_city, q.requested_city_id AS pending_city,
          l.requested_city_id AS allocation_city
        FROM pending_checkouts c JOIN pending_checkout_line_items q ON q.pending_checkout_id = c.id
        JOIN payments p ON p.pending_checkout_id = c.id JOIN payment_line_items l ON l.payment_id = p.id
        WHERE c.id = ${checkout.checkoutId}::uuid
      `);
      expect(credits.rows).toEqual([
        { checkout_city: null, pending_city: null, allocation_city: null },
      ]);
      const rankings = await db.execute<{ shared_total: string }>(sql`
        SELECT shared_total_ranking_credit_paise::text AS shared_total FROM public_city_rankings
        WHERE entity_id = ${entityId}::uuid
      `);
      expect(rankings.rows.length).toBeGreaterThan(1);
      expect(rankings.rows.every(({ shared_total }) => shared_total === after.total)).toBe(true);
      await expect(readPaymentStatus(checkout.checkoutId, token)).resolves.toMatchObject({
        checkout_status: "CAPTURED",
        payment_status: "CAPTURED",
        intent: "RANK_TOP_UP",
        entity_slug: "aarambh-realty",
      });
      await expect(issueOnboardingSession(checkout.checkoutId, token)).resolves.toBeNull();
    });

    it("captures a paid fourth slot as its own allocation without crediting Rank", async () => {
      const db = getDatabase();
      const ownerId = "00000000-0000-4000-8000-000000000001";
      const entityId = "20000000-0000-4000-8000-000000000001";
      const jaipur = "10000000-0000-4000-8000-000000000004";
      const token = makePaymentToken();
      const orderId = `order_${randomUUID()}`;
      const gateway: PaymentGateway = {
        createOrder: vi.fn<PaymentGateway["createOrder"]>(async (order) => ({
          id: orderId,
          status: "created",
          currency: order.currency,
          amountPaise: order.amountPaise,
        })),
      };
      const input = {
        ownerId,
        entityId,
        cityId: jaipur,
        feePaise: 1000n,
        statusTokenHash: tokenDigest(token),
      };
      await expect(createCitySlotCheckout(input, gateway)).resolves.toHaveProperty("error");
      await db.execute(sql`UPDATE cities SET realrank_status = 'LIVE' WHERE id = ${jaipur}::uuid`);
      await db.execute(sql`
        INSERT INTO city_listings (entity_id, city_slot_id, city_id, activated_at, publication_status)
        SELECT ${entityId}::uuid, id, (SELECT id FROM cities WHERE slug = 'ujjain'), now(), 'PUBLISHED'
        FROM city_slots WHERE entity_id = ${entityId}::uuid AND slot_number = 3
      `);
      const before = await getOwnerPosition(ownerId, entityId);
      const result = await createCitySlotCheckout(input, gateway);
      if ("error" in result) throw new Error(result.error);
      await expect(createCitySlotCheckout(input, gateway)).resolves.toHaveProperty("error");
      expect(gateway.createOrder).toHaveBeenCalledTimes(1);
      expect(await getOwnerPosition(ownerId, entityId)).toEqual(before);
      const payload = {
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: `pay_${randomUUID()}`,
              order_id: orderId,
              amount: 1000,
              currency: "INR",
              status: "captured",
              captured: true,
            },
          },
        },
      };
      await processRazorpayWebhook(randomUUID(), payload);
      await processRazorpayWebhook(randomUUID(), payload);
      const after = await getOwnerPosition(ownerId, entityId);
      expect(after.total).toBe(before.total);
      expect(after.cities.some(({ slug }) => slug === "jaipur")).toBe(true);
      const rows = await db.execute(sql`
        SELECT s.slot_number, pli.purpose, pli.amount_paise, rc.id AS rank_credit
        FROM city_slots s JOIN payment_line_items pli ON pli.id = s.purchase_payment_line_item_id
        LEFT JOIN ranking_contributions rc ON rc.payment_line_item_id = pli.id
        WHERE s.entity_id = ${entityId}::uuid AND s.entitlement_source = 'PAID'
      `);
      expect(rows.rows).toEqual([
        { slot_number: 4, purpose: "CITY_SLOT_PURCHASE", amount_paise: "1000", rank_credit: null },
      ]);
      await expect(readPaymentStatus(result.checkout.checkoutId, token)).resolves.toMatchObject({
        intent: "CITY_SLOT_PURCHASE",
        checkout_status: "CAPTURED",
        payment_status: "CAPTURED",
      });
      await expect(issueOnboardingSession(result.checkout.checkoutId, token)).resolves.toBeNull();
    });

    it("requires the initiating browser, then issues one onboarding session after capture", async () => {
      const token = makePaymentToken();
      const gatewayOrderId = `order_${randomUUID()}`;
      const checkout = await createNewEntityCheckout(
        {
          citySlug: "indore",
          entityName: "Payment status integration fixture",
          contactPhoneE164: "+919999999990",
          amountRupees: 10n,
          statusTokenHash: tokenDigest(token),
        },
        {
          async createOrder(order) {
            return {
              id: gatewayOrderId,
              status: "created",
              currency: order.currency,
              amountPaise: order.amountPaise,
            };
          },
        },
      );
      if (!checkout) throw new Error("Missing seeded Indore checkout");

      await expect(readPaymentStatus(checkout.checkoutId, makePaymentToken())).resolves.toBeNull();
      await expect(readPaymentStatus(checkout.checkoutId, token)).resolves.toMatchObject({
        checkout_status: "ORDERED",
        payment_status: "ORDER_CREATED",
      });
      await expect(issueOnboardingSession(checkout.checkoutId, token)).resolves.toBeNull();

      await processRazorpayWebhook(randomUUID(), {
        event: "payment.captured",
        payload: {
          payment: {
            entity: {
              id: `pay_${randomUUID()}`,
              order_id: gatewayOrderId,
              amount: 1000,
              currency: "INR",
              status: "captured",
              captured: true,
            },
          },
        },
      });
      await expect(readPaymentStatus(checkout.checkoutId, token)).resolves.toMatchObject({
        checkout_status: "CAPTURED",
        payment_status: "CAPTURED",
      });
      const [session, repeated] = await Promise.all([
        issueOnboardingSession(checkout.checkoutId, token),
        issueOnboardingSession(checkout.checkoutId, token),
      ]);
      if (!session) throw new Error("Captured payment did not produce an onboarding session");
      expect(session.expiresAt.getTime()).toBeGreaterThan(Date.now());
      expect(repeated).toEqual(session);
      await expect(readOnboardingSession(session.token)).resolves.toMatchObject({
        public_name: "Payment status integration fixture",
        city_name: "Indore",
        last_four: "9990",
      });

      vi.stubEnv("MSG91_WIDGET_ID", "test-widget");
      vi.stubEnv("MSG91_AUTH_KEY", "test-key");
      vi.stubEnv("MSG91_WHATSAPP_WIDGET_ID", "wa-test-widget");
      let identifier = "919999999989";
      const provider = vi.fn<typeof fetch>(async (url, options) => {
        const path = new URL(String(url)).pathname;
        const body = JSON.parse(String(options?.body));
        const message = path.endsWith("/sendOtp")
          ? `${body.widgetId}-request-fixture`
          : path.endsWith("/verifyOtp")
            ? "provider-token"
            : identifier;
        return Response.json({ type: "success", message });
      });
      vi.stubGlobal("fetch", provider);
      try {
        const sends = await Promise.all([
          sendPaidOtp(session.token, "whatsapp"),
          sendPaidOtp(session.token, "whatsapp"),
        ]);
        expect(sends.filter((message) => message === "Code sent by WhatsApp.")).toHaveLength(1);
        expect(provider).toHaveBeenCalledTimes(1);
        await expect(readOnboardingSession(session.token)).resolves.toMatchObject({
          code_channel: "whatsapp",
        });
        await expect(sendPaidOtp(session.token, "sms")).resolves.toContain("Please wait");
        expect(provider).toHaveBeenCalledTimes(1);
        await getDatabase().execute(
          sql`UPDATE payment_success_sessions SET otp_last_sent_at=now()-interval '61 seconds' WHERE token_hash=${tokenDigest(session.token)}`,
        );
        await expect(sendPaidOtp(session.token, "sms")).resolves.toBe("Code sent by SMS.");
        await expect(readOnboardingSession(session.token)).resolves.toMatchObject({
          code_channel: "sms",
        });
        expect(
          provider.mock.calls
            .slice(0, 2)
            .map(([, options]) => JSON.parse(String(options?.body)).widgetId),
        ).toEqual(["wa-test-widget", "test-widget"]);
        await expect(verifyPaidOtp(session.token, "1234")).resolves.toBeNull();

        identifier = "919999999990";
        const owner = await verifyPaidOtp(session.token, "1234");
        if (!owner) throw new Error("OTP did not create an owner session");
        const account = await readOwnerSession(owner.token);
        if (!account) throw new Error("Expected a valid owner session");
        await expect(startOwnerSignIn("+918000000000")).resolves.toBeNull();
        const [firstSignIn, secondSignIn] = await Promise.all([
          startOwnerSignIn("+919999999990", "whatsapp"),
          startOwnerSignIn("+919999999990", "whatsapp"),
        ]);
        const signIn = firstSignIn ?? secondSignIn;
        expect([firstSignIn, secondSignIn].filter(Boolean)).toHaveLength(1);
        if (!signIn) throw new Error("Expected a returning-owner challenge");
        const signInRequest = await getDatabase().execute<{ provider_request_id: string }>(
          sql`SELECT provider_request_id FROM owner_sign_in_challenges WHERE token_hash=${tokenDigest(signIn)}`,
        );
        expect(signInRequest.rows[0]?.provider_request_id).toBe(
          "whatsapp:wa-test-widget-request-fixture",
        );
        await expect(startOwnerSignIn("+919999999990", "sms")).resolves.toBeNull();
        identifier = "919999999989";
        await expect(verifyOwnerSignIn(signIn, "1234")).resolves.toBeNull();
        identifier = "919999999990";
        await getDatabase().execute(
          sql`UPDATE owner_sign_in_challenges SET created_at=now()-interval '61 seconds' WHERE token_hash=${tokenDigest(signIn)}`,
        );
        const switched = await startOwnerSignIn("+919999999990", "sms", signIn);
        if (!switched) throw new Error("Expected the alternate SMS challenge");
        const beforeReplay = provider.mock.calls.length;
        await expect(verifyOwnerSignIn(signIn, "1234")).resolves.toBeNull();
        expect(provider).toHaveBeenCalledTimes(beforeReplay);
        const returned = await Promise.all([
          verifyOwnerSignIn(switched, "1234"),
          verifyOwnerSignIn(switched, "1234"),
        ]);
        expect(returned.filter(Boolean)).toHaveLength(1);
        const returningOwner = returned.find(Boolean);
        if (!returningOwner) throw new Error("Expected a returning-owner session");
        await expect(readOwnerSession(returningOwner.token)).resolves.toEqual(account);
        await expect(verifyOwnerSignIn(switched, "1234")).resolves.toBeNull();

        const [profile] = await ownerProfiles(account.id);
        if (!profile) throw new Error("Expected a profile linked to the verified owner");
        await expect(readVerifiedOnboarding(session.token, randomUUID())).resolves.toBeNull();
        await expect(readVerifiedOnboarding(makePaymentToken(), account.id)).resolves.toBeNull();
        await expect(readVerifiedOnboarding(session.token, account.id)).resolves.toMatchObject({
          slug: profile.slug,
          city_name: "Indore",
          published: true,
        });
        const categories = (await profileCategories()).slice(0, 3).map(({ id }) => id);
        expect(categories).toHaveLength(3);
        const changes = {
          name: "Updated Realrank fixture",
          description: "Profile test description",
          categories,
        };
        await expect(saveOwnerProfile(randomUUID(), profile.id, changes)).resolves.toHaveProperty(
          "error",
        );
        await expect(
          saveOwnerProfile(account.id, profile.id, { ...changes, categories: [randomUUID()] }),
        ).resolves.toHaveProperty("error");
        await expect(publicProfile(profile.slug)).resolves.toHaveProperty("name", profile.name);
        await expect(saveOwnerProfile(account.id, profile.id, changes)).resolves.toEqual({
          slug: profile.slug,
        });
        await expect(saveOwnerProfile(account.id, profile.id, changes)).resolves.toEqual({
          slug: profile.slug,
        });
        await expect(publicProfile(profile.slug)).resolves.toMatchObject({
          name: changes.name,
          description: changes.description,
        });
        expect((await publicProfile(profile.slug))?.category_ids).toEqual(
          expect.arrayContaining(categories),
        );
        await expect(verifyPaidOtp(session.token, "1234")).resolves.toBeNull();
      } finally {
        vi.unstubAllGlobals();
        vi.unstubAllEnvs();
      }
      await expect(readOnboardingSession(session.token)).resolves.toBeNull();
      await expect(issueOnboardingSession(checkout.checkoutId, token)).resolves.toBeNull();
    });
  },
);
