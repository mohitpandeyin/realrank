import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { PublicShell } from "@/components/navigation/Shells";
import { ButtonLink } from "@/components/ui/Button";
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
  return { title: profile.name, description: profile.description ?? undefined };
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
        <ProfileView
          profile={profile}
          actions={
            <ButtonLink variant="primary" href={contact}>
              Contact
            </ButtonLink>
          }
        />
        <PortfolioGrid items={items} entitySlug={profile.slug} />
      </div>
    </PublicShell>
  );
}
