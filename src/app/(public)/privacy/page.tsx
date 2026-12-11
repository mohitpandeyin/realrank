import type { Metadata } from "next";

import { PublicInfoPage } from "@/components/ui/PublicInfoPage";

export const metadata: Metadata = { title: "Privacy", robots: { index: false, follow: false } };

export default function PrivacyPage() {
  return (
    <PublicInfoPage
      title="Privacy"
      description="Privacy content will be finalized before launch."
    />
  );
}
