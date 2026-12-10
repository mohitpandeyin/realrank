"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import { listingEntrySchema } from "@/features/listing-entry/validation";
import type { ListingEntryState } from "@/features/listing-entry/types";
import { ownerCookie, readOwnerSession } from "@/server/auth/paid-onboarding";
import { createOwnerTopUp } from "@/server/db/queries/payment-checkouts";
import { getRazorpayGateway } from "@/server/payments/razorpay";
import {
  checkoutCookie,
  isPaymentToken,
  makePaymentToken,
  tokenDigest,
} from "@/server/payments/session-token";

const inputSchema = z.object({
  entityId: z.uuid(),
  citySlug: z.string().regex(/^[a-z0-9-]{1,120}$/),
  amount: listingEntrySchema.shape.rankAmount,
  claimFirst: z.boolean(),
});

export async function startRankTopUp(
  entityId: string,
  _state: ListingEntryState,
  form: FormData,
): Promise<ListingEntryState> {
  const jar = await cookies();
  const ownerToken = jar.get(ownerCookie)?.value;
  const owner = isPaymentToken(ownerToken) ? await readOwnerSession(ownerToken) : null;
  if (!owner) return { status: "error", message: "Sign in again to add to your Rank total." };

  const input = inputSchema.safeParse({
    entityId,
    citySlug: form.get("city"),
    amount: form.get("amount"),
    claimFirst: form.get("claimFirst") === "true",
  });
  if (!input.success)
    return {
      status: "error",
      message: input.error.issues[0]?.message ?? "Check your amount and city.",
    };
  const token = makePaymentToken();
  try {
    const razorpay = getRazorpayGateway();
    const result = await createOwnerTopUp(
      {
        ownerId: owner.id,
        entityId: input.data.entityId,
        citySlug: input.data.citySlug,
        amountRupees: BigInt(input.data.amount),
        statusTokenHash: tokenDigest(token),
        claimFirst: input.data.claimFirst,
      },
      razorpay.gateway,
    );
    if ("error" in result) return { status: "error", message: result.error };
    jar.set(checkoutCookie(result.checkout.checkoutId), token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/payment/status",
      maxAge: 24 * 60 * 60,
    });
    return {
      status: "checkout",
      checkout: { ...result.checkout, publicKeyId: razorpay.publicKeyId },
    };
  } catch {
    return { status: "error", message: "We could not start the secure payment. Please try again." };
  }
}
