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
  const [selected, setSelected] = useState<CatalogCity | null>(null);
  const [result, setResult] = useState<{
    query: string;
    cities: CatalogCity[];
    failed?: boolean;
  }>();
  const query = search.trim();
  const current = result?.query === query ? result : undefined;
  const isSelected = !!selected && value === selected.slug;
  useEffect(() => {
    if (query.length < 2 || isSelected) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/cities/search?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("City lookup failed");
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
  }, [query, isSelected]);
  return (
    <div className={styles.cityPicker}>
      <label className={styles.srOnly} htmlFor={id}>
        Search city or state
      </label>
      <input
        id={id}
        type="search"
        autoComplete="off"
        placeholder="Search city or state"
        value={search}
        maxLength={80}
        onChange={(event) => {
          setSearch(event.target.value);
          setSelected(null);
          onSelect("");
        }}
      />
      <input type="hidden" name="citySlug" value={value} />
      {!isSelected && current && current.cities.length > 0 && (
        <div className={styles.cityResults} aria-label="Matching cities">
          {current.cities.map((city) => (
            <button
              type="button"
              key={city.slug}
              onClick={() => {
                setSelected(city);
                setSearch(city.name);
                onSelect(city.slug);
              }}
            >
              <strong>{city.name}</strong>
              <small>
                {[city.state, city.district !== city.name ? city.district : null]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </button>
          ))}
        </div>
      )}
      <small aria-live="polite">
        {isSelected
          ? selected?.status === "LIVE"
            ? "This city already has a live index."
            : selected?.state
          : query.length < 2
            ? "Enter at least two characters."
            : !current
              ? "Searching…"
              : current.failed
                ? "City search is unavailable. Try again."
                : !current.cities.length
                  ? "No cities found. Try another city or state."
                  : ""}
      </small>
    </div>
  );
}
