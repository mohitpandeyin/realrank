import { expect, it } from "vitest";
import { indexingEnabled } from "@/config/indexing";
import { checkoutModeAllowed } from "@/server/payments/razorpay";

it("keeps staging out of search and live payment mode", () => {
  expect(indexingEnabled({ APP_ENV: "test", REALRANK_INDEXING_ENABLED: "true" })).toBe(false);
  expect(
    indexingEnabled({
      APP_ENV: "production",
      VERCEL_ENV: "preview",
      REALRANK_INDEXING_ENABLED: "true",
    }),
  ).toBe(false);
  expect(indexingEnabled({ APP_ENV: "production" })).toBe(false);
  expect(indexingEnabled({ APP_ENV: "production", REALRANK_INDEXING_ENABLED: "true" })).toBe(true);
  expect(checkoutModeAllowed("test", "rzp_test_example", false, "preview")).toBe(true);
  expect(checkoutModeAllowed("test", "rzp_live_example", true, "preview")).toBe(false);
  expect(checkoutModeAllowed("production", "rzp_test_example", true)).toBe(false);
  expect(checkoutModeAllowed("production", "rzp_live_example", false)).toBe(false);
  expect(checkoutModeAllowed("production", "rzp_live_example", true, "preview")).toBe(false);
  expect(checkoutModeAllowed("production", "rzp_live_example", true, "production")).toBe(true);
});
