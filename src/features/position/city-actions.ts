"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { ownerCookie, readOwnerSession } from "@/server/auth/paid-onboarding";
import { assignAvailableCity, replaceOwnerCity } from "@/server/db/queries/owner-cities";
import { getCitySlotFeeRupees } from "@/server/payments/city-slot-price";
import { createCitySlotCheckout } from "@/server/db/queries/payment-checkouts";
import { getRazorpayGateway } from "@/server/payments/razorpay";
import type { ListingCheckout } from "@/features/listing-entry/types";
import {
  checkoutCookie,
  isPaymentToken,
  makePaymentToken,
  tokenDigest,
} from "@/server/payments/session-token";

export async function addCityAction(
  entity: string,
  _previous: { error?: string; added?: boolean; replaced?: boolean; checkout?: ListingCheckout },
  form: FormData,
): Promise<{ error?: string; added?: boolean; replaced?: boolean; checkout?: ListingCheckout }> {
  const token = (await cookies()).get(ownerCookie)?.value;
  const owner = isPaymentToken(token) ? await readOwnerSession(token) : null;
  const input = z
    .object({ entity: z.uuid(), city: z.uuid(), listing: z.uuid().nullable() })
    .safeParse({ entity, city: form.get("city"), listing: form.get("listing") });
  if (!owner || !input.success) return { error: "Sign in and choose an available city." };
  try {
    if (form.get("purchase") === "true") {
      const fee = getCitySlotFeeRupees();
      if (!fee || form.get("fee") !== fee)
        return { error: "The city slot fee changed. Refresh and try again." };
      const razorpay = getRazorpayGateway();
      const token = makePaymentToken();
      const result = await createCitySlotCheckout(
        {
          ownerId: owner.id,
          entityId: input.data.entity,
          cityId: input.data.city,
          feePaise: BigInt(fee) * 100n,
          statusTokenHash: tokenDigest(token),
        },
        razorpay.gateway,
      );
      if ("error" in result) return { error: result.error };
      (await cookies()).set(checkoutCookie(result.checkout.checkoutId), token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/payment/status",
        maxAge: 86400,
      });
      return { checkout: { ...result.checkout, publicKeyId: razorpay.publicKeyId } };
    }
    const { entity, city, listing } = input.data;
    const error = listing
      ? await replaceOwnerCity(owner.id, entity, listing, city)
      : await assignAvailableCity(owner.id, entity, city);
    if (error) return { error };
    revalidatePath("/manage");
    return listing ? { replaced: true } : { added: true };
  } catch {
    return { error: "Couldn’t save the city. Please try again." };
  }
}
