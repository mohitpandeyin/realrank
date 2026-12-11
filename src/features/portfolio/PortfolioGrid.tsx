import Link from "next/link";
import { Image as ImageIcon } from "lucide-react";
import type { PortfolioItem } from "@/server/db/queries/portfolio";
import type { PortfolioOptions } from "./details";
import { ProjectPhotos } from "./ProjectPhotos";
import { PortfolioPhoto } from "./PortfolioPhoto";
import { PortfolioEditor } from "./PortfolioEditor";
import styles from "./Portfolio.module.css";

export function portfolioPrice(
  item: Pick<PortfolioItem, "price" | "price_context">,
  compact = false,
) {
  if (!item.price) return null;
  const rupees = Number(item.price) / 100;
  const amount = new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    notation: compact ? "compact" : "standard",
    compactDisplay: "long",
    maximumFractionDigits: 2,
  }).format(rupees);
  return item.price_context === "MONTH" ? `${amount}/mo` : amount;
}

export function PortfolioGrid({
  items,
  entitySlug,
  owner,
}: {
  items: PortfolioItem[];
  entitySlug: string;
  owner?: { entityId: string; options: PortfolioOptions };
}) {
  if (!owner && !items.length) return null;
  return (
    <section className={styles.section} aria-labelledby="rr-portfolio-title">
      <div className={styles.heading}>
        <h2 id="rr-portfolio-title">Portfolio</h2>
        {owner && <PortfolioEditor {...owner} />}
      </div>
      {items.length ? (
        <ul className={styles.grid} role="list">
          {items.map((item) => {
            const live = item.live;
            const price = portfolioPrice(item, item.price_context !== "MONTH");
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
                {(item.locality || item.cities) && (
                  <small>{[item.locality, item.cities].filter(Boolean).join(", ")}</small>
                )}
              </>
            );
            return (
              <li key={item.id} className={styles.item}>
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
                {owner &&
                  item.status === "DRAFT" &&
                  item.moderation === "PENDING" &&
                  !item.submitted && (
                    <div className={styles.draftActions}>
                      <PortfolioEditor {...owner} item={item} />
                      <ProjectPhotos itemId={item.id} count={item.photoIds.length} />
                    </div>
                  )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className={styles.muted}>No projects yet.</p>
      )}
    </section>
  );
}
