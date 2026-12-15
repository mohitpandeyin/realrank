import Link from "next/link";
import { Image as ImageIcon } from "lucide-react";
import type { PortfolioItem } from "@/server/db/queries/portfolio";
import type { PortfolioOptions } from "./details";
import { ProjectPhotos } from "./ProjectPhotos";
import { PortfolioPhoto } from "./PortfolioPhoto";
import { PortfolioFilterGrid } from "./PortfolioFilterGrid";
import { PortfolioEditor } from "./PortfolioEditor";
import styles from "./Portfolio.module.css";

export function portfolioPrice(
  item: Pick<PortfolioItem, "price" | "price_context">,
  compact = false,
) {
  if (!item.price) return null;
  const rupees = Number(item.price) / 100;
  const unit =
    compact && rupees >= 10000000
      ? { factor: 10000000, label: " crore" }
      : compact && rupees >= 100000
        ? { factor: 100000, label: " lakh" }
        : { factor: 1, label: "" };
  const amount =
    "₹" +
    new Intl.NumberFormat("en-IN", {
      maximumFractionDigits: 2,
    }).format(rupees / unit.factor) +
    unit.label;
  return item.price_context === "MONTH" ? `${amount}/mo` : amount;
}

export function PortfolioGrid({
  items,
  entitySlug,
  owner,
  relatedLabel,
}: {
  items: PortfolioItem[];
  entitySlug: string;
  owner?: { entityId: string; options: PortfolioOptions };
  relatedLabel?: string;
}) {
  if (relatedLabel && !items.length) return null;
  const revisions = new Map(
    items.filter((item) => item.revisionOfId).map((item) => [item.revisionOfId, item]),
  );
  const roots = items.filter((item) => !item.revisionOfId);
  const entries = roots.map((item) => {
    const live = item.live;
    const revision = owner && live ? revisions.get(item.id) : undefined;
    const price = portfolioPrice(item, item.price_context !== "MONTH");
    const updated =
      item.updated && Number.isFinite(Date.parse(item.updated))
        ? "Updated " +
          new Intl.DateTimeFormat("en-IN", {
            day: "numeric",
            month: "short",
            timeZone: "Asia/Kolkata",
          }).format(new Date(item.updated))
        : null;
    const meta = [[item.locality, item.cities].filter(Boolean).join(", "), updated]
      .filter(Boolean)
      .join(" · ");
    const content = (
      <>
        <span className={styles.thumbnail}>
          {item.photoIds[0] ? (
            <PortfolioPhoto id={item.photoIds[0]} alt="" />
          ) : (
            <ImageIcon size={22} aria-hidden="true" />
          )}
          {price && <span className={styles.price}>{price}</span>}
        </span>
        <strong>{item.title}</strong>
        {meta && <small>{meta}</small>}
      </>
    );
    const editableDraft =
      item.status === "DRAFT" && item.moderation === "PENDING" && !item.submitted;
    return {
      id: item.id,
      category: item.categoryCode,
      content: (
        <>
          {live ? (
            <Link href={`/entity/${entitySlug}/portfolio/${item.slug}`}>{content}</Link>
          ) : (
            <div>{content}</div>
          )}
          {owner && !live && (
            <small>
              {item.submitted ? "In review" : item.status === "DRAFT" ? "Draft" : "Private"}
            </small>
          )}
          {owner && !item.submitted && item.reviewNote && (
            <p className={styles.muted}>{item.reviewNote}</p>
          )}
          {owner && live && (
            <div className={styles.draftActions}>
              <PortfolioEditor {...owner} item={revision ?? item} publishedItem={item} />
              {item.featuredOrder && (
                <small className={styles.projectState}>Featured {item.featuredOrder}</small>
              )}
              {revision && (
                <small className={styles.projectState}>
                  {revision.submitted ? "Changes in review" : "Draft changes"}
                </small>
              )}
              {revision && !revision.submitted && (
                <>
                  {revision.reviewNote && <p className={styles.muted}>{revision.reviewNote}</p>}
                  <ProjectPhotos itemId={revision.id} count={revision.photoCount} revision />
                </>
              )}
            </div>
          )}
          {owner && editableDraft && (
            <div className={styles.draftActions}>
              <PortfolioEditor {...owner} item={item} />
              <ProjectPhotos itemId={item.id} count={item.photoCount} />
            </div>
          )}
        </>
      ),
    };
  });
  const showFilters = !relatedLabel && roots.filter((item) => item.live).length >= 7;
  return (
    <section className={styles.section} aria-labelledby="rr-portfolio-title">
      <div className={styles.heading}>
        <h2 id="rr-portfolio-title">{relatedLabel || "Portfolio"}</h2>
        {owner && <PortfolioEditor {...owner} />}
      </div>
      {entries.length ? (
        showFilters ? (
          <PortfolioFilterGrid entries={entries} />
        ) : (
          <ul className={styles.grid} role="list">
            {entries.map(({ id, content }) => (
              <li key={id} className={styles.item}>
                {content}
              </li>
            ))}
          </ul>
        )
      ) : (
        <div className={styles.emptyPortfolio}>
          <ImageIcon size={25} aria-hidden="true" />
          <strong>
            {owner ? "Add your first portfolio item" : "No portfolio items shared yet"}
          </strong>
          {owner && (
            <p className={styles.muted}>Add a project to show visitors what’s available.</p>
          )}
        </div>
      )}
    </section>
  );
}
