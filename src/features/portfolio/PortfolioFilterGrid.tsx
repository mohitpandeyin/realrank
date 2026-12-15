"use client";

import { useState, type ReactNode } from "react";
import styles from "./Portfolio.module.css";

const filters = [
  ["ALL", "All"],
  ["RESIDENTIAL", "Residential"],
  ["COMMERCIAL", "Commercial"],
  ["LAND_PLOT", "Land & Plot"],
] as const;

export function PortfolioFilterGrid({
  entries,
}: {
  entries: { id: string; category: string | null; content: ReactNode }[];
}) {
  const [active, setActive] = useState<string>("ALL");
  const visible = entries.filter(({ category }) => active === "ALL" || category === active);
  return (
    <>
      <div role="group" aria-label="Portfolio filters" className={styles.filters}>
        {filters.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={active === value}
            onClick={() => setActive(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <span className={styles.srOnly} role="status">
        {visible.length} portfolio items shown.
      </span>
      {visible.length ? (
        <ul className={styles.grid} role="list">
          {visible.map(({ id, content }) => (
            <li key={id} className={styles.item}>
              {content}
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.filterEmpty}>No projects in this category yet.</p>
      )}
    </>
  );
}
