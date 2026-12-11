"use client";

import { useState } from "react";
import styles from "./Insights.module.css";

const dateLabel = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

export function Trend({
  label,
  dates,
  points,
}: {
  label: string;
  dates: string[];
  points: Map<string, number>;
}) {
  const values = dates.map((date) => points.get(date) ?? 0);
  const max = Math.max(...values, 1);
  const [active, setActive] = useState(values.length - 1);
  const selected = Math.min(active, values.length - 1);
  const x = (i: number) => (i / Math.max(values.length - 1, 1)) * 1000;
  const y = (v: number) => 99 - (v / max) * 96;
  const path = values.map((value, i) => `${x(i)},${y(value)}`).join(" ");
  return (
    <div className={styles.chart}>
      <div className={styles.chartTitle}>
        <h2>{label}</h2>
        <p>
          {dateLabel.format(Date.parse(dates[selected]))} · <strong>{values[selected]}</strong>
        </p>
      </div>
      <div className={styles.chartArea}>
        <svg
          viewBox="0 0 1000 100"
          preserveAspectRatio="none"
          role="img"
          aria-label={`Daily ${label.toLowerCase()}`}
          onPointerMove={(event) => {
            const rect = event.currentTarget.getBoundingClientRect();
            setActive(
              Math.max(
                0,
                Math.min(
                  values.length - 1,
                  Math.round(((event.clientX - rect.left) / rect.width) * (values.length - 1)),
                ),
              ),
            );
          }}
        >
          <path
            d="M0 3H1000 M0 51H1000 M0 99H1000"
            className={styles.gridline}
            vectorEffect="non-scaling-stroke"
          />
          <polygon points={`0,99 ${path} 1000,99`} className={styles.chartFill} />
          <polyline points={path} className={styles.series} vectorEffect="non-scaling-stroke" />
          <line
            x1={x(selected)}
            x2={x(selected)}
            y1="0"
            y2="100"
            className={styles.crosshair}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        <div className={styles.chartDates}>
          <span>{dateLabel.format(Date.parse(dates[0]))}</span>
          <span>{dateLabel.format(Date.parse(dates[dates.length - 1]))}</span>
        </div>
        <input
          type="range"
          min={0}
          max={values.length - 1}
          value={selected}
          onChange={(event) => setActive(Number(event.target.value))}
          aria-label="Explore daily values"
          aria-valuetext={`${dateLabel.format(Date.parse(dates[selected]))}: ${values[selected]}`}
        />
      </div>
      <details>
        <summary>Daily values</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">{label}</th>
            </tr>
          </thead>
          <tbody>
            {dates.map((date, index) => (
              <tr key={date}>
                <th scope="row">{dateLabel.format(Date.parse(date))}</th>
                <td>{values[index]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
