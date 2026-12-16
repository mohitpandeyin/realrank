import Link from "next/link";
import type { getOwnerPosition } from "@/server/db/queries/owner-position";
import { RankTopUp } from "./RankTopUp";
import styles from "./OwnerPosition.module.css";

const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
});

export function OwnerPosition({
  index,
  entityId,
}: {
  entityId: string;
  index: Awaited<ReturnType<typeof getOwnerPosition>>;
}) {
  const rankedCities = index.cities.filter(({ position }) => position !== null);
  const highestEstimate = rankedCities.reduce((highest, { position, firstAmount }) => {
    const estimate = Number(firstAmount);
    return Number(position) > 1 ? Math.max(estimate, highest) : highest;
  }, 0);
  const firstAmount =
    highestEstimate > 0 && highestEstimate <= 999_999_999 ? String(highestEstimate) : null;
  return (
    <section className={styles.section} id="realrank-index" aria-labelledby="rr-owner-index-title">
      <div className={styles.sectionHead}>
        <h2 id="rr-owner-index-title">Realrank Index</h2>
        <p className={styles.total}>
          Rank total <strong>{rupees.format(Number(index.total) / 100)}</strong>
        </p>
      </div>
      {index.cities.length > 0 ? (
        <ul aria-label="City positions">
          {index.cities.map(({ city, slug, position }) => (
            <li key={slug}>
              {position ? <Link href={`/${slug}`}>{city}</Link> : <span>{city}</span>}
              <strong>{position ? `#${position}` : "Unranked"}</strong>
            </li>
          ))}
        </ul>
      ) : (
        <p>No active cities yet.</p>
      )}
      {rankedCities.length > 0 && (
        <RankTopUp key={entityId} entityId={entityId} firstAmount={firstAmount} />
      )}
    </section>
  );
}
