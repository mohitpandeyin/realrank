import { afterEach, describe, expect, it, vi } from "vitest";
import {
  availableOtpChannels,
  otpProviderFor,
  readOtpRequest,
  storedOtpRequest,
  verifyStoredOtp,
} from "@/server/auth/otp-provider";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("MSG91 OTP channel routing", () => {
  it("retains SMS-only compatibility and never advertises an unavailable or duplicate widget", () => {
    vi.stubEnv("MSG91_AUTH_KEY", "fixture-key");
    vi.stubEnv("MSG91_WIDGET_ID", "sms-widget");
    vi.stubEnv("MSG91_WHATSAPP_WIDGET_ID", "");
    expect(availableOtpChannels()).toEqual(["sms"]);
    vi.stubEnv("MSG91_WHATSAPP_WIDGET_ID", "sms-widget");
    expect(availableOtpChannels()).toEqual(["sms"]);
    vi.stubEnv("MSG91_WHATSAPP_WIDGET_ID", "wa-widget");
    expect(availableOtpChannels()).toEqual(["whatsapp", "sms"]);
    expect(readOtpRequest("legacy-id")).toEqual({ channel: "sms", requestId: "legacy-id" });
  });

  it("selects distinct widgets for initial delivery and verifies the exact phone", async () => {
    vi.stubEnv("MSG91_AUTH_KEY", "fixture-key");
    vi.stubEnv("MSG91_WIDGET_ID", "sms-widget");
    vi.stubEnv("MSG91_WHATSAPP_WIDGET_ID", "wa-widget");
    vi.stubEnv("MSG91_WHATSAPP_AUTH_KEY", "wa-key");
    let identifier = "919999999990";
    const mock = vi.fn<typeof fetch>(async (url, options) => {
      const path = new URL(String(url)).pathname;
      const body = JSON.parse(String(options?.body));
      const message = path.endsWith("/verifyAccessToken")
        ? identifier
        : path.endsWith("/verifyOtp")
          ? "provider-token"
          : body.widgetId + "-request";
      return Response.json({ type: "success", message });
    });
    vi.stubGlobal("fetch", mock);
    const wa = otpProviderFor("whatsapp")!;
    const sms = otpProviderFor("sms")!;
    const waId = storedOtpRequest("whatsapp", await wa.send("+919999999990"));
    const smsId = storedOtpRequest("sms", await sms.send("+919999999990"));
    expect(waId).toBe("whatsapp:wa-widget-request");
    expect(smsId).toBe("sms-widget-request");
    expect(JSON.parse(String(mock.mock.calls[0][1]?.body))).toEqual({
      widgetId: "wa-widget",
      identifier,
    });
    expect(mock.mock.calls[0][1]?.headers).toMatchObject({ authkey: "wa-key" });
    await expect(verifyStoredOtp(waId, "123456", "+919999999990")).resolves.toBe(true);
    expect(JSON.parse(String(mock.mock.calls[2][1]?.body))).toMatchObject({
      widgetId: "wa-widget",
      reqId: "wa-widget-request",
    });
    identifier = "919999999989";
    await expect(verifyStoredOtp(smsId, "1234", "+919999999990")).resolves.toBe(false);
    expect(JSON.parse(String(mock.mock.calls[4][1]?.body))).toMatchObject({
      widgetId: "sms-widget",
      reqId: "sms-widget-request",
    });
  });
});
