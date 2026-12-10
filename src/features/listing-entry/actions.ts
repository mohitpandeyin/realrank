"use server";

import { cookies } from "next/headers";

import { createNewEntityCheckout } from "@/server/db/queries/payment-checkouts";
import { checkoutCookie, makePaymentToken, tokenDigest } from "@/server/payments/session-token";
import { getRazorpayGateway, PaymentConfigurationError } from "@/server/payments/razorpay";

import type { ListingEntryState } from "./types";
import { listingEntrySchema } from "./validation";

export async function startListingCheckout(
  citySlug: string | null,
  _previousState: ListingEntryState,
  formData: FormData,
): Promise<ListingEntryState> {
  const selectedCity = citySlug ?? formData.get("citySlug");
  if (
    typeof selectedCity !== "string" ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(selectedCity) ||
    selectedCity.length > 120
  ) {
    return { status: "error", message: "Choose a city from the search results." };
  }
  const parsed = listingEntrySchema.safeParse({
    entityName: formData.get("entityName"),
    contactNumber: formData.get("contactNumber"),
    rankAmount: formData.get("rankAmount"),
  });

  if (!parsed.success) {
    const fields = parsed.error.flatten().fieldErrors;
    return {
      status: "error",
      fieldErrors: {
        entityName: fields.entityName,
        contactNumber: fields.contactNumber,
        rankAmount: fields.rankAmount,
      },
      message: "Check the highlighted details and try again.",
    };
  }

  let checkout: Awaited<ReturnType<typeof createNewEntityCheckout>>;
  let publicKeyId: string;
  const token = makePaymentToken();
  try {
    const razorpay = getRazorpayGateway();
    publicKeyId = razorpay.publicKeyId;
    checkout = await createNewEntityCheckout(
      {
        citySlug: selectedCity,
        requestCityOpening: citySlug === null,
        entityName: parsed.data.entityName,
        contactPhoneE164: `+91${parsed.data.contactNumber}`,
        amountRupees: BigInt(parsed.data.rankAmount),
        statusTokenHash: tokenDigest(token),
      },
      razorpay.gateway,
    );
  } catch (error) {
    if (error instanceof PaymentConfigurationError) {
      return {
        status: "error",
        message: "Test payments are not configured on this environment yet.",
      };
    }
    return {
      status: "error",
      message: "We could not start the secure payment right now. Please try again.",
    };
  }
  if (!checkout) {
    return {
      status: "error",
      message: "This city is not currently available for new listings.",
    };
  }

  (await cookies()).set(checkoutCookie(checkout.checkoutId), token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/payment/status",
    maxAge: 24 * 60 * 60,
  });

  return {
    status: "checkout",
    checkout: { ...checkout, publicKeyId },
    message: "Secure payment is ready.",
  };
}
