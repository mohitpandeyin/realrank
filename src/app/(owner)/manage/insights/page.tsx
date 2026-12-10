import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { InsightsFilters } from "@/features/insights/Filters";
import styles from "@/features/insights/Insights.module.css";
import { insightMetrics, isMetric, type Metric } from "@/features/insights/metrics";
import { insightDates, insightRange } from "@/features/insights/range";
import { Trend } from "@/features/insights/Trend";
import { queryInsights } from "@/server/analytics/posthog";
import { ownerCookie, readOwnerSession } from "@/server/auth/paid-onboarding";
import { publicPortfolio } from "@/server/db/queries/portfolio";
import { ownerProfiles } from "@/server/db/queries/profiles";
import { isPaymentToken } from "@/server/payments/session-token";

export const metadata: Metadata = { title: "Insights" };

export default async function InsightsPage({ searchParams }: PageProps<"/manage/insights">) {
  const token = (await cookies()).get(ownerCookie)?.value;
  const owner = isPaymentToken(token) ? await readOwnerSession(token) : null;
  if (!owner) redirect("/access");

  const filters = await searchParams;
  const profiles = await ownerProfiles(owner.id);
  const profile = filters.listing
    ? profiles.find(({ slug }) => slug === filters.listing)
    : profiles[0];
  if (filters.listing && !profile) notFound();
  if (!profile)
    return (
      <section className={styles.page}>
        <h1>Insights</h1>
        <p>Add a listing to see its activity here.</p>
      </section>
    );

  const projects = await publicPortfolio(profile.id);
  const project = projects.find(({ slug }) => slug === filters.project);
  if (filters.project && !project) notFound();
  const range = insightRange(filters.range, filters.from, filters.to);
  const metric =
    isMetric(filters.metric) && (!project || filters.metric !== "entity_profile_viewed")
      ? filters.metric
      : project
        ? "portfolio_item_viewed"
        : "entity_profile_viewed";
  const data = await queryInsights(profile.id, metric, range.from, range.to, project?.id).catch(
    () => null,
  );
  const metrics = (Object.keys(insightMetrics) as Metric[]).filter(
    (key) => !project || key !== "entity_profile_viewed",
  );
  const format = new Intl.NumberFormat("en-IN");
  const percentage = new Intl.NumberFormat("en-IN", { style: "percent", maximumFractionDigits: 1 });
  function metricUrl(key: Metric) {
    const query = new URLSearchParams({ listing: profile!.slug, range: range.range, metric: key });
    if (project) query.set("project", project.slug);
    if (range.range === "custom") {
      query.set("from", range.from);
      query.set("to", range.to);
    }
    return `/manage/insights?${query}`;
  }
  return (
    <section className={styles.page}>
      <header>
        <h1>Insights</h1>
        <p>Monitor views and contact clicks for {profile.name}.</p>
      </header>
      {profiles.length > 1 && (
        <nav className={styles.metrics} aria-label="Your listings">
          {profiles.map(({ slug, name }) => (
            <Link
              key={slug}
              href={`/manage/insights?listing=${slug}`}
              aria-current={slug === profile.slug ? "page" : undefined}
            >
              {name}
            </Link>
          ))}
        </nav>
      )}
      <InsightsFilters
        key={`${profile.slug}:${project?.slug ?? ""}:${range.range}:${range.from}:${range.to}`}
        listing={profile.slug}
        project={project?.slug}
        projects={projects.map(({ slug, title }) => ({ slug, title }))}
        metric={metric}
        range={range.invalid ? "custom" : range.range}
        from={range.from}
        to={range.to}
      />
      {range.invalid && (
        <p role="alert">Choose valid dates ending today or earlier, within a 92-day range.</p>
      )}
      {!data ? (
        <p role="status">Insights are temporarily unavailable. Try again later.</p>
      ) : Object.values(data.totals).every((total) => total === 0) ? (
        <p>
          No activity yet for this date range. Views and contact clicks will appear here as people
          visit.
        </p>
      ) : (
        <div className={styles.section}>
          <nav className={styles.metrics} aria-label="Metrics">
            {metrics.map((key) => (
              <Link
                key={key}
                href={metricUrl(key)}
                aria-current={metric === key ? "true" : undefined}
              >
                {insightMetrics[key]}
                <strong>{format.format(data.totals[key])}</strong>
              </Link>
            ))}
          </nav>
          {project && data.totals.portfolio_item_viewed > 0 && (
            <p>
              Contact rate{" "}
              {percentage.format(data.totals.contact_clicked / data.totals.portfolio_item_viewed)}
            </p>
          )}
          {data.points.size > 1 ? (
            <Trend
              label={insightMetrics[metric]}
              dates={insightDates(range.from, range.to)}
              points={data.points}
            />
          ) : (
            <p>Daily trends appear after activity on more than one day.</p>
          )}
        </div>
      )}
    </section>
  );
}
