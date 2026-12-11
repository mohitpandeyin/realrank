import type { MetadataRoute } from "next";
import { indexingEnabled } from "@/config/indexing";

export default function robots(): MetadataRoute.Robots {
  if (!indexingEnabled()) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/manage", "/api", "/access", "/onboarding", "/payment"],
    },
  };
}
