import type { MetadataRoute } from "next";
import { indexingEnabled, metadataOrigin } from "@/config/indexing";

export default function robots(): MetadataRoute.Robots {
  if (!indexingEnabled()) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    sitemap: new URL("/sitemap.xml", metadataOrigin()).href,
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/manage", "/api", "/access", "/onboarding", "/payment"],
    },
  };
}
