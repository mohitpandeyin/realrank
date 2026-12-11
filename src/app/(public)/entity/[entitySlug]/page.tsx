import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { indexingEnabled, metadataOrigin, profileCanIndex } from "@/config/indexing";

import { PublicShell } from "@/components/navigation/Shells";
import { TrackView, TrackedContact } from "@/features/insights/TrackInsight";
import { captureEnabled } from "@/server/analytics/posthog";
import { PortfolioGrid } from "@/features/portfolio/PortfolioGrid";
import { SocialLinks } from "@/features/profile/SocialLinks";
import { profileSocialLinks } from "@/server/db/queries/social-links";
import { ProfileIndex } from "@/features/profile/ProfileIndex";
import { getPublicPosition } from "@/server/db/queries/owner-position";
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
    robots:
      indexingEnabled() && profileCanIndex(profile) ? undefined : { index: false, follow: false },
  };
}

export default async function EntityPage({ params }: EntityPageProps) {
  const profile = await getProfile((await params).entitySlug);
  if (!profile) notFound();

  const [items, index, links] = await Promise.all([
    publicPortfolio(profile.id),
    getPublicPosition(profile.id),
    profileSocialLinks(profile.id),
  ]);
  const contact =
    profile.method === "WHATSAPP"
      ? `https://wa.me/${profile.phone.slice(1)}`
      : `tel:${profile.phone}`;
  const schema = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: profile.name,
    url: new URL("/entity/" + profile.slug, metadataOrigin()).href,
    description: profile.description ?? undefined,
  };
  return (
    <PublicShell profile>
      {profileCanIndex(profile) && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }}
        />
      )}
      <div className={styles.rrProfile}>
        {captureEnabled() && <TrackView entityId={profile.id} />}
        <ProfileView
          profile={profile}
          social={<SocialLinks links={links} />}
          actions={
            <TrackedContact href={contact} entityId={profile.id} enabled={captureEnabled()} />
          }
        />
        <ProfileIndex index={index} />
        <PortfolioGrid items={items} entitySlug={profile.slug} />
      </div>
    </PublicShell>
  );
}
