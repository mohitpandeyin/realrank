import type { Metadata } from "next";
import Link from "next/link";
import { PublicInfoPage } from "@/components/ui/PublicInfoPage";

export const metadata: Metadata = {
  title: "How it works",
  alternates: { canonical: "/how-it-works" },
};

export default function HowItWorksPage() {
  return (
    <PublicInfoPage
      title="How Realrank works"
      description="Discover real estate companies and marketers in your city, or create a profile to showcase your work."
    >
      <h2>Explore a city</h2>
      <p>
        Browse the Realrank Index by city and category. Open a profile to explore its projects and
        contact the company or marketer directly.
      </p>
      <h2>List your entity</h2>
      <p>
        Choose your city and Rank Amount, complete payment and verify your mobile number to manage
        your profile. Add your categories and projects from My Profile.
      </p>
      <h2>Build your presence</h2>
      <p>
        Your shared Rank total determines your position in active cities. Positions can change as
        other entities add to their Rank totals. You can monitor profile views, project views and
        contact clicks in Insights.
      </p>
      <p>
        <Link href="/ranking-policy">Read the Ranking Policy</Link> ·{" "}
        <Link href="/">Browse Realrank</Link>
      </p>
    </PublicInfoPage>
  );
}
