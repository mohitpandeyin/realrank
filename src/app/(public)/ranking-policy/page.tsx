import type { Metadata } from "next";
import Link from "next/link";
import { PublicInfoPage } from "@/components/ui/PublicInfoPage";

export const metadata: Metadata = {
  title: "Ranking Policy",
  alternates: { canonical: "/ranking-policy" },
};

export default function RankingPolicyPage() {
  return (
    <PublicInfoPage
      title="Ranking Policy"
      description="Realrank is a paid discovery index of real estate companies and marketers."
    >
      <h2>How positions are calculated</h2>
      <p>
        Eligible entities are ordered by their shared Rank total, highest first. When totals are
        equal, the time at which the total and city eligibility were reached determines the order. A
        stable internal identifier resolves any remaining ties.
      </p>
      <h2>Rank amounts and city coverage</h2>
      <p>
        Confirmed Rank contributions add to the same total across an entity’s active cities. Paid
        city slot fees are separate and do not increase that total. Refunds and chargebacks
        affecting Rank contributions reverse the corresponding credit.
      </p>
      <h2>Positions can change</h2>
      <p>
        Estimated claim amounts are based on the current index. Other confirmed contributions or
        changes in eligibility can alter positions. A payment adds the purchased contribution and
        does not guarantee a lasting position.
      </p>
      <h2>What the Index represents</h2>
      <p>
        Positions represent paid visibility. They do not measure service quality, reviews,
        recommendations, property availability or business verification. A phone verification
        indicator confirms control of the contact number.
      </p>
      <p>
        <Link href="/help">Questions about ranking?</Link>
      </p>
    </PublicInfoPage>
  );
}
