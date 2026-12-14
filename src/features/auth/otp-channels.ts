export type OtpChannel = "whatsapp" | "sms";

export function isOtpChannel(value: unknown): value is OtpChannel {
  return value === "whatsapp" || value === "sms";
}

export function otpChannelName(channel: OtpChannel) {
  return channel === "whatsapp" ? "WhatsApp" : "SMS";
}
