import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { PublicShell } from "@/components/navigation/Shells";
import { TrackView, TrackedContact } from "@/features/insights/TrackInsight";
import { captureEnabled } from "@/server/analytics/posthog";
import { PortfolioGrid } from "@/features/portfolio/PortfolioGrid";
import { ProfileView } from "@/features/profile/ProfileView";
import styles from "@/features/profile/Profile.module.css";
import { publicPortfolio } from "@/server/db/queries/portfolio";
import { publicProfile } from "@/server/db/queries/profiles";

type EntityPageProps = { params: Promise<{ entitySlug: string }> };
const getProfile = cache(publicProfile);

export async function generateMetadata({ params }: EntityPageProps): Promise<Metadata> {
  const profile = await getProfile((await params).entitySlug);
  if (!profile) return {};
  return {
    title: profile.name,
    description: profile.description ?? undefined,
    alternates: { canonical: "/entity/" + profile.slug },
  };
}

export default async function EntityPage({ params }: EntityPageProps) {
  const profile = await getProfile((await params).entitySlug);
  if (!profile) notFound();

  const items = await publicPortfolio(profile.id);
  const contact =
    profile.method === "WHATSAPP"
      ? `https://wa.me/${profile.phone.slice(1)}`
      : `tel:${profile.phone}`;
  return (
    <PublicShell profile>
      <div className={styles.rrProfile}>
        {captureEnabled() && <TrackView entityId={profile.id} />}
        <ProfileView
          profile={profile}
          actions={
            <TrackedContact href={contact} entityId={profile.id} enabled={captureEnabled()} />
          }
        />
        <PortfolioGrid items={items} entitySlug={profile.slug} />
      </div>
    </PublicShell>
  );
}
