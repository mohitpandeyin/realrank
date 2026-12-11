"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import type { Metric } from "./metrics";
import { ranges } from "./range";
import styles from "./Insights.module.css";

export function InsightsFilters({
  listing,
  project,
  projects,
  metric,
  range,
  from,
  to,
}: {
  listing: string;
  project?: string;
  projects: { slug: string; title: string }[];
  metric: Metric;
  range: string;
  from: string;
  to: string;
}) {
  const [custom, setCustom] = useState(range === "custom");
  return (
    <form className={styles.filters} method="get">
      <input type="hidden" name="listing" value={listing} />
      <input type="hidden" name="metric" value={metric} />
      <div className={styles.ranges} aria-label="Date range">
        {Object.entries(ranges).map(([value, label]) =>
          value === "custom" ? (
            <button key={value} type="button" aria-pressed={custom} onClick={() => setCustom(true)}>
              {label}
            </button>
          ) : (
            <button
              key={value}
              name="range"
              value={value}
              type="submit"
              aria-pressed={!custom && range === value}
              formNoValidate
            >
              {label}
            </button>
          ),
        )}
      </div>
      <div className={styles.filterContext}>
        <p>
          {from.split("-").reverse().join("/")} – {to.split("-").reverse().join("/")}
        </p>
        <Field id="insights-project" label="Project">
          <Select id="insights-project" name="project" defaultValue={project ?? ""}>
            <option value="">All projects</option>
            {projects.map(({ slug, title }) => (
              <option key={slug} value={slug}>
                {title}
              </option>
            ))}
          </Select>
        </Field>
        {!custom && (
          <Button name="range" value={range} type="submit">
            Apply
          </Button>
        )}
      </div>
      {custom && (
        <div className={styles.customRange}>
          <Field id="insights-from" label="Start date">
            <Input id="insights-from" name="from" type="date" defaultValue={from} required />
          </Field>
          <Field id="insights-to" label="End date">
            <Input id="insights-to" name="to" type="date" defaultValue={to} required />
          </Field>
          <Button name="range" value="custom" type="submit">
            Apply
          </Button>
        </div>
      )}
    </form>
  );
}
