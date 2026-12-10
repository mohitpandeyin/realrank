"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { ListingCheckout } from "@/features/listing-entry/types";

export function useRazorpayCheckout(
  checkoutDetails: ListingCheckout | undefined,
  description: string,
  contact?: string,
  beforeOpen?: () => void,
) {
  const router = useRouter();
  const [checkoutMessage, setCheckoutMessage] = useState<string | null>(null);
  const openedOrderId = useRef<string | null>(null);
  useEffect(() => {
    if (!checkoutDetails) return;
    if (openedOrderId.current === checkoutDetails.orderId) return;

    let cancelled = false;
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => {
      if (cancelled) return;
      type RazorpayConstructor = new (options: Record<string, unknown>) => { open(): void };
      const Razorpay = (window as typeof window & { Razorpay?: RazorpayConstructor }).Razorpay;
      if (!Razorpay) {
        setCheckoutMessage("Secure payment could not be loaded. Please try again.");
        return;
      }

      const showPaymentStatus = () =>
        router.push(`/payment/status?checkout=${checkoutDetails.checkoutId}`);
      const checkout = new Razorpay({
        key: checkoutDetails.publicKeyId,
        amount: checkoutDetails.amountPaise,
        currency: checkoutDetails.currency,
        name: "Realrank",
        description,
        order_id: checkoutDetails.orderId,
        prefill: contact ? { contact } : undefined,
        theme: { color: "#cc4f2a" },
        handler: showPaymentStatus,
        modal: {
          ondismiss: showPaymentStatus,
        },
      });
      openedOrderId.current = checkoutDetails.orderId;
      beforeOpen?.();
      checkout.open();
    };
    script.onerror = () => {
      if (!cancelled) setCheckoutMessage("Secure payment could not be loaded. Please try again.");
    };
    document.head.append(script);

    return () => {
      cancelled = true;
      script.remove();
    };
  }, [beforeOpen, checkoutDetails, contact, description, router]);
  return checkoutMessage;
}
