import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { PublicShell } from "@/components/navigation/Shells";
import { areaUnits, purposes, roomConfigurations } from "@/features/portfolio/details";
import { PortfolioPhoto } from "@/features/portfolio/PortfolioPhoto";
import { portfolioPrice } from "@/features/portfolio/PortfolioGrid";
import styles from "@/features/portfolio/Portfolio.module.css";
import profileStyles from "@/features/profile/Profile.module.css";
import { TrackView, TrackedContact } from "@/features/insights/TrackInsight";
import { captureEnabled } from "@/server/analytics/posthog";
import { publicProfile } from "@/server/db/queries/profiles";
import { publicPortfolioItem } from "@/server/db/queries/portfolio";

type Props = { params: Promise<{ entitySlug: string; itemSlug: string }> };
const getItem = cache(publicPortfolioItem);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { entitySlug, itemSlug } = await params;
  const item = await getItem(entitySlug, itemSlug);
  return item
    ? {
        title: item.title,
        description: item.description ?? undefined,
        alternates: { canonical: "/entity/" + entitySlug + "/portfolio/" + itemSlug },
        robots: { index: false },
      }
    : {};
}

export default async function PortfolioItemPage({ params }: Props) {
  const { entitySlug, itemSlug } = await params;
  const [item, profile] = await Promise.all([
    getItem(entitySlug, itemSlug),
    publicProfile(entitySlug),
  ]);
  if (!item || !profile) notFound();
  const tracking = captureEnabled();
  const contact =
    profile.method === "WHATSAPP"
      ? `https://wa.me/${profile.phone.slice(1)}`
      : `tel:${profile.phone}`;
  const price = portfolioPrice(item);
  const location = [item.locality, item.cities].filter(Boolean).join(", ");
  const unit = areaUnits.find(({ value }) => value === item.areaUnit);
  const facts = [
    item.categoryName,
    item.typeName,
    roomConfigurations.find(({ value }) => value === item.configuration)?.label,
    item.landUseNames.length ? item.landUseNames.join(", ") + " plot use" : null,
    purposes.find(({ value }) => value === item.purpose)?.label,
    item.area && unit
      ? `${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 4 }).format(Number(item.area))} ${unit.label}`
      : null,
  ].filter(Boolean);
  return (
    <PublicShell profile>
      <div className={profileStyles.rrProfile}>
        {tracking && <TrackView entityId={profile.id} itemId={item.id} />}
        <Link href={`/entity/${entitySlug}`}>Back to profile</Link>
        <article className={styles.detail}>
          <h1>{item.title}</h1>
          {location && <p className={styles.muted}>{location}</p>}
          {price && (
            <p>
              <strong>{price}</strong>
            </p>
          )}
          {facts.length > 0 && <p className={styles.muted}>{facts.join(" · ")}</p>}
          {item.photoIds.length > 0 && (
            <div className={styles.gallery}>
              {item.photoIds.map((id, i) => (
                <PortfolioPhoto key={id} id={id} alt={`${item.title}, photo ${i + 1}`} />
              ))}
            </div>
          )}
          {item.description && <p>{item.description}</p>}
          <TrackedContact
            href={contact}
            entityId={profile.id}
            itemId={item.id}
            enabled={tracking}
          />
        </article>
      </div>
    </PublicShell>
  );
}
