import Link from "next/link";
import { ChevronRight, Info } from "lucide-react";
import styles from "./Profile.module.css";

const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
});

export function ProfileIndex({
  index,
  owner = false,
}: {
  index: {
    total: string;
    cities: { city: string | null; slug: string | null; position: string | null }[];
  };
  owner?: boolean;
}) {
  const cities = index.cities.filter((c) => c.city && c.slug && c.position);
  if (!cities.length) return null;
  return (
    <section className={styles.rrIndexStrip} aria-label="Realrank Index positions">
      {cities.map((c) => (
        <Link key={c.slug} href={"/" + c.slug}>
          <small>{c.city}</small>
          <strong>#{c.position}</strong>
        </Link>
      ))}
      <span>
        <small>Rank total</small>
        <strong>{rupees.format(Number(index.total) / 100)}</strong>
      </span>
      <Link
        className={styles.rrIndexInfo}
        href={owner ? "#realrank-index" : "/ranking-policy"}
        aria-label={owner ? "Manage Rank total" : "How ranking works"}
      >
        {owner ? (
          <ChevronRight size={18} aria-hidden="true" />
        ) : (
          <Info size={18} aria-hidden="true" />
        )}
      </Link>
    </section>
  );
}
