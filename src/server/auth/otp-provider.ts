import "server-only";

import type { OtpChannel } from "@/features/auth/otp-channels";
import { createMsg91OtpProvider } from "./msg91";

// The Send OTP API uses the widget's configured primary channel, not a
// per-request channel. Two distinct widgets make either initial choice honest.
export function otpProviderFor(channel: OtpChannel) {
  const smsWidget = process.env.MSG91_WIDGET_ID?.trim();
  const widgetId =
    channel === "whatsapp" ? process.env.MSG91_WHATSAPP_WIDGET_ID?.trim() : smsWidget;
  const authKey =
    (channel === "whatsapp" && process.env.MSG91_WHATSAPP_AUTH_KEY?.trim()) ||
    process.env.MSG91_AUTH_KEY?.trim();
  if (!widgetId || !authKey || (channel === "whatsapp" && widgetId === smsWidget)) return null;
  return createMsg91OtpProvider({ widgetId, authKey });
}

export function availableOtpChannels(): OtpChannel[] {
  return (["whatsapp", "sms"] as const).filter((channel) => otpProviderFor(channel) !== null);
}

// Existing stored bare request IDs are SMS. Prefix only WhatsApp IDs so
// in-flight SMS challenges survive deployment without a schema migration.
export function storedOtpRequest(channel: OtpChannel, requestId: string) {
  return channel === "whatsapp" ? "whatsapp:" + requestId : requestId;
}

export function readOtpRequest(stored: string): { channel: OtpChannel; requestId: string } {
  return stored.startsWith("whatsapp:")
    ? { channel: "whatsapp", requestId: stored.slice("whatsapp:".length) }
    : { channel: "sms", requestId: stored };
}

export async function verifyStoredOtp(stored: string, code: string, expectedPhone: string) {
  const { channel, requestId } = readOtpRequest(stored);
  return (await otpProviderFor(channel)?.verify(requestId, code, expectedPhone)) ?? false;
}
