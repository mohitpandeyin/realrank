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
  const [selectedRange, setSelectedRange] = useState(range);

  return (
    <form className={styles.filters} method="get">
      <input type="hidden" name="listing" value={listing} />
      <input type="hidden" name="metric" value={metric} />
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
      <Field id="insights-range" label="Date range">
        <Select
          id="insights-range"
          name="range"
          value={selectedRange}
          onChange={(event) => setSelectedRange(event.target.value)}
        >
          {Object.entries(ranges).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </Field>
      {selectedRange === "custom" && (
        <>
          <Field id="insights-from" label="Start date">
            <Input id="insights-from" name="from" type="date" defaultValue={from} required />
          </Field>
          <Field id="insights-to" label="End date">
            <Input id="insights-to" name="to" type="date" defaultValue={to} required />
          </Field>
        </>
      )}
      <Button type="submit">Apply</Button>
    </form>
  );
}
