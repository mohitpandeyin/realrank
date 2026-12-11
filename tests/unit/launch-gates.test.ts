import { expect, it } from "vitest";
import { indexingEnabled, metadataOrigin, profileCanIndex } from "@/config/indexing";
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

it("uses the branch origin for Preview when APP_URL is unset or localhost", () => {
  expect(
    metadataOrigin({
      VERCEL_ENV: "preview",
      APP_URL: "http://localhost:3000",
      VERCEL_BRANCH_URL: "preview.example.test",
    }).origin,
  ).toBe("https://preview.example.test");
  expect(
    metadataOrigin({
      VERCEL_ENV: "production",
      APP_URL: "https://realrank.in",
      VERCEL_PROJECT_PRODUCTION_URL: "other.example.test",
    }).origin,
  ).toBe("https://realrank.in");
  expect(metadataOrigin({}).origin).toBe("http://localhost:3000");
});

it("requires verified public contact and a useful description for profile indexing", () => {
  expect(profileCanIndex({ verified: false, description: "A description" })).toBe(false);
  expect(profileCanIndex({ verified: true, description: "  " })).toBe(false);
  expect(profileCanIndex({ verified: true, description: "A description" })).toBe(true);
});
