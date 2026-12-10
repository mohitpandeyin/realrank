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
  const path = values
    .map((value, i) => {
      const x = (i / Math.max(values.length - 1, 1)) * 1000;
      return `${x},${99 - (value / max) * 96}`;
    })
    .join(" ");

  return (
    <div className={styles.chart}>
      <svg
        viewBox="0 0 1000 100"
        preserveAspectRatio="none"
        role="img"
        aria-label={`Daily ${label.toLowerCase()}`}
      >
        <path
          d="M0 3H1000 M0 51H1000 M0 99H1000"
          className={styles.gridline}
          vectorEffect="non-scaling-stroke"
        />
        <polyline points={path} className={styles.series} vectorEffect="non-scaling-stroke" />
      </svg>
      <div className={styles.chartDates}>
        <span>{dateLabel.format(Date.parse(dates[0]))}</span>
        <span>{dateLabel.format(Date.parse(dates[dates.length - 1]))}</span>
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
