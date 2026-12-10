"use client";

import { useEffect, useId, useState } from "react";
import type { CatalogCity } from "@/server/db/queries/city-catalog";
import styles from "./CityOpening.module.css";

export function CityPicker({
  value,
  onSelect,
}: {
  value: string;
  onSelect: (slug: string) => void;
}) {
  const id = useId();
  const [search, setSearch] = useState("");
  const [result, setResult] = useState<{
    query: string;
    cities: CatalogCity[];
    failed?: boolean;
  }>();
  const query = search.trim();
  const current = result?.query === query ? result : undefined;

  useEffect(() => {
    if (query.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/cities/search?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("City lookup failed.");
        const { cities } = (await response.json()) as { cities: CatalogCity[] };
        if (!controller.signal.aborted) setResult({ query, cities });
      } catch {
        if (!controller.signal.aborted) setResult({ query, cities: [], failed: true });
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return (
    <div className={styles.cityPicker}>
      <label htmlFor={`${id}-search`}>Search city or state</label>
      <input
        id={`${id}-search`}
        type="search"
        autoComplete="off"
        value={search}
        maxLength={80}
        onChange={(event) => {
          setSearch(event.target.value);
          onSelect("");
        }}
      />
      {current && current.cities.length > 0 && (
        <>
          <label htmlFor={`${id}-city`}>City</label>
          <select
            id={`${id}-city`}
            name="citySlug"
            value={value}
            onChange={(event) => onSelect(event.target.value)}
          >
            <option value="">Select a city</option>
            {current.cities.map(({ slug, name, state, district }) => (
              <option key={slug} value={slug}>
                {[name, state, district && district !== name ? district : null]
                  .filter(Boolean)
                  .join(", ")}
              </option>
            ))}
          </select>
        </>
      )}
      <small aria-live="polite">
        {query.length < 2
          ? "Enter at least two characters."
          : !current
            ? "Searching…"
            : current.failed
              ? "City search is unavailable. Edit your search to try again."
              : !current.cities.length
                ? "No cities found. Try a city or state name."
                : current.cities.find((city) => city.slug === value)?.status === "LIVE"
                  ? "This city already has a live index."
                  : ""}
      </small>
    </div>
  );
}
