import type { Metadata } from "next";
import Link from "next/link";
import { PublicInfoPage } from "@/components/ui/PublicInfoPage";

export const metadata: Metadata = {
  title: "Refund Policy",
  robots: { index: false, follow: false },
};

export default function RefundPolicyPage() {
  return (
    <PublicInfoPage
      title="Refund Policy"
      description="Refund policy preview. Final terms will be approved before live payments are enabled."
    >
      <h2>When a refund may be considered</h2>
      <p>
        Technical failure, duplicate payment, rejection by Realrank, or applicable legal
        requirements may be grounds for a refund request.
      </p>
      <h2>Request a review</h2>
      <p>
        Use Help &amp; Support and include your order reference and a description of the issue. The
        payment and allocation records will be reviewed.
      </p>
      <h2>Effect on Rank</h2>
      <p>
        A confirmed refund affecting a Rank contribution reverses the corresponding credit. Paid
        city slot fees are accounted for separately.
      </p>
      <p>
        <Link href="/help?context=payment#rr-report-issue">Get payment help</Link>
      </p>
    </PublicInfoPage>
  );
}
