"use server";

import { cookies } from "next/headers";

import { ownerCookie, readOwnerSession } from "@/server/auth/paid-onboarding";
import { createSupportTicket } from "@/server/db/queries/support";
import { readPaymentStatus } from "@/server/payments/payment-status";
import { checkoutCookie, isCheckoutId, isPaymentToken } from "@/server/payments/session-token";

import { sanitizeScreenshot } from "@/server/media/support-screenshot";

import { isIssueType, maxScreenshotBytes, supportSource } from "./options";

type ReportState = { reference?: string; error?: string };

export async function submitIssue(
  source: string,
  checkout: string | undefined,
  _previous: ReportState,
  form: FormData,
): Promise<ReportState> {
  const type = form.get("type");
  const description = String(form.get("description") ?? "").trim();
  const phone = String(form.get("phone") ?? "").trim();
  const order = type === "payment" ? String(form.get("order") ?? "").trim() : "";
  if (!isIssueType(type) || !description || description.length > 1000) {
    return { error: "Choose an issue and describe what happened in 1,000 characters or fewer." };
  }
  if (!/^[6-9][0-9]{9}$/.test(phone)) {
    return { error: "Enter a valid 10-digit Indian mobile number." };
  }
  if (order && !/^[A-Za-z0-9_-]{1,64}$/.test(order)) {
    return { error: "Enter the order number as it appears on the payment screen." };
  }

  const uploaded = form.get("screenshot");
  let screenshot: Buffer | undefined;
  if (uploaded instanceof File && uploaded.size > 0) {
    if (uploaded.size > maxScreenshotBytes) return { error: "Use a screenshot up to 3 MB." };
    try {
      screenshot = await sanitizeScreenshot(uploaded);
    } catch {
      return { error: "Choose a valid PNG, JPEG or WebP screenshot." };
    }
  }

  try {
    const browser = await cookies();
    const ownerToken = browser.get(ownerCookie)?.value;
    const owner = isPaymentToken(ownerToken) ? await readOwnerSession(ownerToken) : null;
    let checkoutId = null;
    if (type === "payment" && isCheckoutId(checkout)) {
      const token = browser.get(checkoutCookie(checkout))?.value;
      if (isPaymentToken(token) && (await readPaymentStatus(checkout, token)))
        checkoutId = checkout;
    }
    const id = await createSupportTicket({
      ownerId: owner?.id ?? null,
      checkoutId,
      source: supportSource(source),
      type,
      description,
      phone: `+91${phone}`,
      orderReference: checkoutId ? null : order || null,
      screenshot,
    });
    return id
      ? { reference: `RR-SUP-${id.toUpperCase()}` }
      : { error: "Too many reports for this number. Please try again in an hour." };
  } catch {
    console.error("Support ticket submission failed");
    return { error: "We couldn’t submit your report. Please try again." };
  }
}
