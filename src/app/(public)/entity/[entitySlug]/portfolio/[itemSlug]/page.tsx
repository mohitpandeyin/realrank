import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { notFound } from "next/navigation";
import { cache } from "react";
import { PublicShell } from "@/components/navigation/Shells";
import { areaUnits, purposes, roomConfigurations } from "@/features/portfolio/details";
import { ShareProject } from "@/features/portfolio/ShareProject";
import { ProjectGallery } from "@/features/portfolio/ProjectGallery";
import { PortfolioGrid, portfolioPrice } from "@/features/portfolio/PortfolioGrid";
import styles from "@/features/portfolio/Portfolio.module.css";
import profileStyles from "@/features/profile/Profile.module.css";
import { TrackView, TrackedContact } from "@/features/insights/TrackInsight";
import { captureEnabled } from "@/server/analytics/posthog";
import { publicProfile } from "@/server/db/queries/profiles";
import {
  publicPortfolioItem,
  publicPortfolio,
  publicProjectDetails,
} from "@/server/db/queries/portfolio";
import type { ReactNode } from "react";

type Props = { params: Promise<{ entitySlug: string; itemSlug: string }> };
const getItem = cache(publicPortfolioItem);
const number = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
function secureLink(value: string | null) {
  try {
    const u = new URL(value || "");
    return u.protocol === "https:" && !u.username && !u.password ? u.href : null;
  } catch {
    return null;
  }
}
function displayDate(value: string | null | undefined) {
  return value && Number.isFinite(Date.parse(value)) ? date.format(new Date(value)) : null;
}
function Facts({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className={styles.projectFacts}>
      {rows
        .filter(([, value]) => value)
        .map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
    </dl>
  );
}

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
  const [project, otherItems] = await Promise.all([
    publicProjectDetails(item.id),
    publicPortfolio(profile.id),
  ]);
  const { details, configurations, amenities, registrations } = project;
  const tracking = captureEnabled();
  const contact =
    profile.method === "WHATSAPP"
      ? `https://wa.me/${profile.phone.slice(1)}`
      : `tel:${profile.phone}`;
  const price = portfolioPrice(item, item.price_context !== "MONTH");
  const location = [item.locality, item.cities].filter(Boolean).join(", ");
  const unit = areaUnits.find(({ value }) => value === item.areaUnit);
  const configuration =
    details?.configuration ||
    roomConfigurations.find(({ value }) => value === item.configuration)?.label;
  const brochure = secureLink(details?.brochure ?? null);
  const facts: [string, ReactNode][] = [
    ["Property category", item.categoryName],
    ["Property type", item.typeName],
    ["Purpose", purposes.find(({ value }) => value === item.purpose)?.label],
    ["Configuration", configuration],
    ["Area", item.area && unit ? `${number.format(Number(item.area))} ${unit.label}` : null],
    ["Land use", item.landUseNames.join(", ")],
    ["Project status", details?.status],
    ["Possession", displayDate(details?.possession)],
    ["Last confirmed", displayDate(details?.confirmed)],
  ];
  return (
    <PublicShell profile contentReport>
      <div className={profileStyles.rrProfile}>
        {tracking && <TrackView entityId={profile.id} itemId={item.id} />}
        <Link className={styles.projectBack} href={`/entity/${entitySlug}`}>
          <ArrowLeft size={16} aria-hidden="true" /> Back to {profile.name}
        </Link>
        <article className={styles.projectHero}>
          <ProjectGallery ids={item.photoIds} title={item.title} />
          <div className={styles.projectIdentity}>
            <Link className={styles.projectEntity} href={`/entity/${entitySlug}`}>
              <span aria-hidden="true">
                {profile.name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((word) => word[0])
                  .join("")
                  .toUpperCase()}
              </span>
              <span>
                <strong>{profile.name}</strong>
                <small>
                  {profile.verified && (
                    <>
                      <ShieldCheck size={13} aria-hidden="true" /> Phone verified ·{" "}
                    </>
                  )}
                  View profile
                </small>
              </span>
            </Link>
            {details?.status && <small className={styles.projectStatus}>{details.status}</small>}
            <h1>{item.title}</h1>
            {location && <p className={styles.muted}>{location}</p>}
            {(configuration || details?.possession) && (
              <Facts
                rows={[
                  ["Homes", configuration],
                  ["Possession", displayDate(details?.possession)],
                ]}
              />
            )}
            {price && <strong className={styles.projectPrice}>{price}</strong>}
            <div className={styles.projectActions}>
              <TrackedContact
                href={contact}
                entityId={profile.id}
                itemId={item.id}
                enabled={tracking}
                label={`Contact ${profile.name}`}
              />
              {brochure && (
                <a href={brochure} target="_blank" rel="noopener noreferrer">
                  View brochure ↗
                </a>
              )}
              <ShareProject title={item.title} />
            </div>
          </div>
        </article>
        {item.description && (
          <section className={styles.projectSection}>
            <h2>About this project</h2>
            <p>{item.description}</p>
          </section>
        )}
        {facts.some(([, v]) => v) && (
          <section className={styles.projectSection}>
            <h2>Project details</h2>
            <Facts rows={facts} />
          </section>
        )}
        {configurations.length > 0 && (
          <section className={styles.projectSection}>
            <h2>Configurations</h2>
            <ul className={styles.projectConfig}>
              {configurations.map((c, i) => {
                const u = areaUnits.find((x) => x.value === c.unit) ?? areaUnits[1];
                const area = [c.minimum, c.maximum]
                  .filter((v, j, a) => v && a.indexOf(v) === j)
                  .map((v) => number.format(Number(v) / Number(u.factor)))
                  .join("–");
                const amount = c.minPrice
                  ? portfolioPrice({ price: c.minPrice, price_context: null }, true)
                  : null;
                return (
                  <li key={i}>
                    <span>
                      <strong>{c.label}</strong>
                      {area && (
                        <small>
                          {area} {u.label}
                        </small>
                      )}
                    </span>
                    {amount && (
                      <strong>
                        {c.maxPrice && c.maxPrice !== c.minPrice ? "From " : ""}
                        {amount}
                      </strong>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        {amenities.length > 0 && (
          <section className={styles.projectSection}>
            <h2>Amenities</h2>
            <ul className={styles.projectAmenities}>
              {amenities.map(({ name }) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          </section>
        )}
        {(location || details?.address) && (
          <section className={styles.projectSection}>
            <h2>Location</h2>
            <p>{details?.address || location}</p>
            <small>Location supplied by the entity.</small>
          </section>
        )}
        <section className={styles.projectSection}>
          <h2>Project information</h2>
          <Facts
            rows={[
              ["Developer", details?.developer],
              ["Information source", profile.name],
            ]}
          />
          {registrations.length > 0 && (
            <ul className={styles.projectConfig}>
              {registrations.map((r) => (
                <li key={r.authority + r.number}>
                  <span>
                    {r.authority} registration{r.phase && ` · ${r.phase}`}
                  </span>
                  {secureLink(r.url) ? (
                    <a href={secureLink(r.url)!} target="_blank" rel="noopener noreferrer">
                      {r.number}
                    </a>
                  ) : (
                    <strong>{r.number}</strong>
                  )}
                </li>
              ))}
            </ul>
          )}
          <p className={styles.muted}>
            Information is supplied by the entity. Realrank has not independently verified
            ownership, availability, pricing or project claims. Confirm material details directly.
          </p>
        </section>
        <PortfolioGrid
          items={otherItems.filter((other) => other.id !== item.id).slice(0, 3)}
          entitySlug={entitySlug}
          relatedLabel={`More from ${profile.name}`}
        />
        <p className={styles.projectReport}>
          <Link href="/help?context=public&type=content&intent=report#rr-report-issue">
            Report incorrect information
          </Link>
        </p>
      </div>
    </PublicShell>
  );
}
