import {
  BedDouble,
  Building,
  Building2,
  Factory,
  Gavel,
  Gem,
  Grid2X2,
  House,
  KeyRound,
  Map,
  MessageCircle,
  Phone,
  Sprout,
  Users,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { MoreFilters } from "./MoreFilters";

import { ListingEntryForm } from "@/features/listing-entry/ListingEntryForm.client";
import type {
  DiscoveryEntity,
  DiscoveryFilter,
  PublicDiscovery,
} from "@/server/db/queries/public-discovery";

import styles from "./DiscoveryHome.module.css";
import { StickyListingAction } from "./StickyListingAction";

const filterIcons: Record<string, LucideIcon> = {
  RESIDENTIAL: House,
  COMMERCIAL: Building2,
  LAND_PLOT: Map,
  RENTALS: KeyRound,
  NEW_PROJECTS: Building,
  LUXURY: Gem,
  INDUSTRIAL: Factory,
  WAREHOUSES: Warehouse,
  CO_WORKING: Users,
  AGRICULTURAL: Sprout,
  PG_HOSTELS: BedDouble,
  FARMHOUSES: House,
  AUCTION_PROPERTIES: Gavel,
};

function formatRupees(paise: bigint): string {
  return `₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(
    Number(paise / 100n),
  )}`;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function filterHref(filter: DiscoveryFilter | null, cityPath: string, canonical: boolean): string {
  if (!filter) return `${cityPath}#realrank-index`;
  const slug = encodeURIComponent(filter.slug);
  return canonical
    ? `${cityPath}/category/${slug}#realrank-index`
    : `${cityPath}?category=${slug}#realrank-index`;
}

function FilterLink({
  filter,
  active,
  compact = false,
  href,
}: {
  filter: DiscoveryFilter;
  active: boolean;
  compact?: boolean;
  href: string;
}) {
  const Icon = filterIcons[filter.code] ?? Grid2X2;
  return (
    <Link
      className={`${styles.rrFilter} ${compact ? styles.rrFilterCompact : ""}`}
      href={href}
      aria-label={filter.name}
      aria-current={active ? "page" : undefined}
    >
      <Icon aria-hidden="true" size={17} />
      <span>{filter.name}</span>
    </Link>
  );
}

function EntityCard({
  entity,
  citySlug,
  claimPath,
  acceptingListings,
}: {
  entity: DiscoveryEntity;
  citySlug: string;
  claimPath: string;
  acceptingListings: boolean;
}) {
  const isWhatsapp = entity.contactMethod === "WHATSAPP";
  const ContactIcon = isWhatsapp ? MessageCircle : Phone;
  const normalizedPhone = entity.contactPhoneE164.replace(/\D/g, "");
  const contactHref = isWhatsapp
    ? `https://wa.me/${normalizedPhone}`
    : `tel:${entity.contactPhoneE164}`;
  const nextRupee = entity.rankTotalPaise / 100n + 1n;
  const claimAmountRupees = nextRupee < 10n ? 10n : nextRupee;

  return (
    <article
      className={`${styles.rrEntityCard} ${entity.position <= 3 ? styles.rrEntityCardLeader : ""} ${
        entity.position === 1 ? styles.rrEntityCardFirst : ""
      }`}
    >
      <span className={styles.rrPosition} aria-label={`Position ${entity.position}`}>
        #{entity.position}
      </span>
      <span className={styles.rrEntityLogo} aria-hidden="true">
        {initials(entity.name)}
      </span>
      <div className={styles.rrEntityMain}>
        <div className={styles.rrEntityTitleRow}>
          <span className={styles.rrMobileLogo} aria-hidden="true">
            {initials(entity.name)}
          </span>
          <Link href={`/entity/${entity.slug}`}>{entity.name}</Link>
        </div>
        {entity.description ? (
          <p className={styles.rrEntityDescription}>{entity.description}</p>
        ) : null}
        {entity.categories.length > 0 ? (
          <p className={styles.rrEntityCategories}>{entity.categories.join(" · ")}</p>
        ) : null}
        <a
          className={styles.rrContact}
          href={contactHref}
          target={isWhatsapp ? "_blank" : undefined}
          rel={isWhatsapp ? "noreferrer" : undefined}
          aria-label={`Contact ${entity.name} by ${isWhatsapp ? "WhatsApp" : "phone"}`}
        >
          <ContactIcon aria-hidden="true" size={16} />
          Contact
        </a>
      </div>
      <div className={styles.rrEntitySide}>
        <span className={styles.rrRankTotal}>
          <strong>{formatRupees(entity.rankTotalPaise)}</strong>
          <span>rank total</span>
        </span>
        {acceptingListings && (
          <Link
            className={styles.rrClaim}
            href={`${claimPath}?amount=${claimAmountRupees.toString()}#rr-entry-form`}
            aria-label={`Claim #${entity.position} for ${formatRupees(claimAmountRupees * 100n)} in ${citySlug}`}
          >
            Claim #{entity.position} for {formatRupees(claimAmountRupees * 100n)}
          </Link>
        )}
      </div>
    </article>
  );
}

export function DiscoveryHome({
  discovery,
  initialAmountRupees,
  cityPath = "/",
  requestedPage,
}: {
  discovery: PublicDiscovery;
  initialAmountRupees: string;
  cityPath?: string;
  requestedPage?: string | string[];
}) {
  const primaryFilters = discovery.filters.filter((filter) => filter.group === "PRIMARY");
  const moreFilters = discovery.filters.filter((filter) => filter.group === "MORE");
  const canonicalFilters = cityPath !== "/";
  const pageSize = 50;
  const total = discovery.entities.length;
  const count = Math.max(1, Math.ceil(total / pageSize));
  const requested = Number(Array.isArray(requestedPage) ? requestedPage[0] : requestedPage);
  const page = Number.isSafeInteger(requested) && requested > 0 ? Math.min(requested, count) : 1;
  const start = (page - 1) * pageSize;
  const entities = discovery.entities.slice(start, start + pageSize);
  const group = (rank: number) =>
    rank <= 3
      ? { label: "Top 3", range: "Highest Rank totals" }
      : rank <= 10
        ? { label: "Top 10", range: "#4–10" }
        : rank <= 20
          ? { label: "Top 20", range: "#11–20" }
          : { label: "All listings", range: `#21–${total}` };
  function pageHref(num: number) {
    const path =
      canonicalFilters && discovery.activeFilterSlug
        ? `${cityPath}/category/${discovery.activeFilterSlug}`
        : cityPath;
    const query = new URLSearchParams();
    if (!canonicalFilters && discovery.activeFilterSlug)
      query.set("category", discovery.activeFilterSlug);
    if (num > 1) query.set("page", String(num));
    return path + (query.size ? "?" + query : "") + "#realrank-index";
  }

  return (
    <>
      <section className={styles.rrHero} id="rr-discovery-hero">
        <div className={styles.rrLiveStatus}>
          <span aria-hidden="true" />
          Now live in {discovery.city.name} · Rankings update after payment
        </div>
        <h1>
          The Real Estate <em>Discovery&nbsp;Index</em> of Companies &amp; Marketers.
        </h1>
        <p>
          Where real estate companies and marketers claim prime digital visibility across leading
          property categories. Bid transparently, showcase live portfolios, and connect directly
          with high-intent property buyers—zero commission fees, zero middleman algorithms.
        </p>
        {discovery.city.acceptingListings ? (
          <ListingEntryForm
            key={discovery.city.slug + ":" + initialAmountRupees}
            citySlug={discovery.city.slug}
            initialAmountRupees={initialAmountRupees}
            firstPlaceAmountRupees={discovery.firstPlaceAmountRupees}
          />
        ) : (
          <p>New listings are temporarily unavailable in this city.</p>
        )}
      </section>

      {discovery.city.acceptingListings && <StickyListingAction />}

      <section className={styles.rrIndex} id="realrank-index">
        <div className={styles.rrRankingToolbar}>
          <div className={styles.rrIndexInner}>
            <div className={styles.rrIndexHeader}>
              <div>
                <h2>Realrank Index</h2>
                <p>
                  Discover real estate companies and marketers, explore portfolios, and connect
                  directly.
                </p>
              </div>
              <p className={styles.rrRankingDisclosure}>
                Paid ranking · not a quality score or recommendation
              </p>
            </div>

            <div className={styles.rrRankingControls}>
              <div
                className={styles.rrFilterRail}
                aria-label="Filter the Realrank Index by category"
              >
                <Link
                  className={styles.rrFilter}
                  href={filterHref(null, cityPath, canonicalFilters)}
                  aria-current={discovery.activeFilterSlug === null ? "page" : undefined}
                >
                  <Grid2X2 aria-hidden="true" size={17} />
                  <span>All</span>
                </Link>
                {primaryFilters.map((filter) => (
                  <FilterLink
                    key={filter.code}
                    filter={filter}
                    href={filterHref(filter, cityPath, canonicalFilters)}
                    active={discovery.activeFilterSlug === filter.slug}
                  />
                ))}
              </div>
              <MoreFilters
                active={moreFilters.some((filter) => filter.slug === discovery.activeFilterSlug)}
              >
                {moreFilters.map((filter) => (
                  <FilterLink
                    key={filter.code}
                    filter={filter}
                    href={filterHref(filter, cityPath, canonicalFilters)}
                    compact
                    active={discovery.activeFilterSlug === filter.slug}
                  />
                ))}
              </MoreFilters>
            </div>
          </div>
        </div>
        <div className={styles.rrIndexInner}>
          <div className={styles.rrRankings} aria-label="Entity rankings">
            {discovery.entities.length === 0 ? (
              <div className={styles.rrEmptyState}>
                <strong>No matching entities yet</strong>
                <span>
                  {discovery.city.acceptingListings
                    ? "Try another category or be the first to list here."
                    : "Try another category."}
                </span>
              </div>
            ) : (
              entities.map((entity, index) => (
                <div className={styles.rrRankingEntry} key={entity.id}>
                  {(index === 0 ||
                    group(entities[index - 1].position).label !== group(entity.position).label) && (
                    <div className={styles.rrRankGroup}>
                      <strong>{group(entity.position).label}</strong>
                      <span>{group(entity.position).range}</span>
                    </div>
                  )}
                  <EntityCard
                    entity={entity}
                    citySlug={discovery.city.slug}
                    claimPath={cityPath}
                    acceptingListings={discovery.city.acceptingListings}
                  />
                </div>
              ))
            )}
          </div>

          <div className={styles.rrPaginationWrap}>
            <span>
              {total
                ? `${start + 1}–${Math.min(start + pageSize, total)} of ${total} entities`
                : "0 entities"}
            </span>
            {count > 1 && (
              <nav className={styles.rrPagination} aria-label="Rankings pages">
                {page > 1 ? (
                  <Link href={pageHref(page - 1)}>Previous</Link>
                ) : (
                  <span aria-disabled="true">Previous</span>
                )}
                {[
                  ...new Set(
                    [1, page - 1, page, page + 1, count].filter((n) => n >= 1 && n <= count),
                  ),
                ]
                  .sort((a, b) => a - b)
                  .map((n) => (
                    <Link
                      key={n}
                      href={pageHref(n)}
                      aria-label={`Page ${n}`}
                      aria-current={n === page ? "page" : undefined}
                    >
                      {n}
                    </Link>
                  ))}
                {page < count ? (
                  <Link href={pageHref(page + 1)}>Next</Link>
                ) : (
                  <span aria-disabled="true">Next</span>
                )}
              </nav>
            )}
          </div>
          <p className={styles.rrIndexNote}>
            Positions are paid and ordered by Rank total—not by quality, reviews, recommendation or
            business verification. <Link href="/ranking-policy">How ranking works</Link>
          </p>
        </div>
      </section>
    </>
  );
}
