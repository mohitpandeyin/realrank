import "server-only";

import { z } from "zod";

const endpoint = "https://api.msg91.com/api/v5/widget";

const reply = z.object({ type: z.string(), message: z.string() });

type WidgetOperation = "sendOtp" | "retryOtp" | "verifyOtp" | "verifyAccessToken";

export interface OtpProvider {
  send(phone: string): Promise<string>;
  resend(requestId: string): Promise<void>;
  verify(requestId: string, code: string, expectedPhone: string): Promise<boolean>;
}

export function createMsg91OtpProvider(
  config: { widgetId: string; authKey: string },
  request: typeof fetch = fetch,
): OtpProvider {
  async function call(operation: WidgetOperation, body: Record<string, string>) {
    const response = await request(`${endpoint}/${operation}`, {
      method: "POST",
      headers: { "content-type": "application/json", authkey: config.authKey },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    }).catch(() => {
      console.warn("MSG91 OTP request failed", { operation, reason: "network" });
      throw new Error("OTP provider unavailable");
    });

    const parsed = reply.safeParse(await response.json().catch(() => null));
    if (!response.ok || !parsed.success || parsed.data.type !== "success") {
      console.warn("MSG91 OTP request rejected", {
        operation,
        status: response.status,
        reason: parsed.success ? rejectionCategory(parsed.data.message) : "unexpected-response",
      });
    }
    if (!response.ok) throw new Error("OTP provider unavailable");
    if (!parsed.success) throw new Error("Unexpected OTP provider response");
    return parsed.data;
  }

  return {
    async send(phone) {
      const result = await call("sendOtp", {
        widgetId: config.widgetId,
        identifier: indianIdentifier(phone),
      });
      if (result.type !== "success" || !result.message) throw new Error("OTP could not be sent");
      return result.message;
    },
    async resend(reqId) {
      const result = await call("retryOtp", { widgetId: config.widgetId, reqId });
      if (result.type !== "success") throw new Error("OTP could not be resent");
    },
    async verify(reqId, otp, expectedPhone) {
      const identifier = indianIdentifier(expectedPhone);
      if (!/^(?:\d{4}|\d{6})$/.test(otp)) return false;
      const verified = await call("verifyOtp", { widgetId: config.widgetId, reqId, otp });
      if (verified.type !== "success" || !verified.message) return false;
      const access = await call("verifyAccessToken", { "access-token": verified.message });
      return access.type === "success" && access.message.replace(/^\+/, "") === identifier;
    },
  };
}

function indianIdentifier(phone: string) {
  const match = /^(?:\+?91)?([6-9]\d{9})$/.exec(phone);
  if (!match) throw new Error("Invalid Indian mobile number");
  return `91${match[1]}`;
}

function rejectionCategory(message: string) {
  if (/captcha|invisible/i.test(message)) return "widget-security";
  if (/auth|access denied|permission|forbidden|unauthorized/i.test(message)) return "authorization";
  if (/wallet|credit|balance|fund/i.test(message)) return "balance";
  if (/template|channel|sender|dlt/i.test(message)) return "delivery-configuration";
  if (/widget/i.test(message)) return "widget";
  if (/number|mobile|identifier|country/i.test(message)) return "recipient";
  if (/retry|attempt|limit|too many/i.test(message)) return "rate-limit";
  return "provider-rejected";
}
