import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { changedAt } from "@/features/admin-entities/display";
import { CityForm } from "@/features/admin-cities/CityForm";
import { can } from "@/features/auth/policy";
import styles from "@/features/support/Support.module.css";
import { readStaffSession, uuid } from "@/server/auth/staff";
import { staffCity, cityActivity } from "@/server/db/queries/staff-cities";

export default async function AdminCityPage({ params }: PageProps<"/admin/cities/[id]">) {
  const staff = await readStaffSession();
  if (!staff) redirect("/admin/access");
  if (!can(staff.role, "moderation:manage")) notFound();
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const city = await staffCity(staff.id, id);
  if (!city) notFound();
  const history = await cityActivity(staff.id, id);
  return (
    <section className={styles.page}>
      <header>
        <Link href="/admin/cities">Back to cities</Link>
        <h1>{city.name}</h1>
        <p>
          {city.state}
          {city.district && " · " + city.district}
        </p>
      </header>
      <section className={styles.section}>
        <h2>Details</h2>
        <p>Catalogue: {city.catalog_status}</p>
        <p>Realrank publication: {city.realrank_status}</p>
        <p>Source: {city.source_active ? "Active" : "Inactive"}</p>
        <p>Aliases: {city.aliases.join(", ") || "None recorded"}</p>
        <p>
          Source references:{" "}
          {city.sources.map((s) => s.source + " " + s.code).join(", ") || "None recorded"}
        </p>
        <p>{city.ranked} ranked entities</p>
        {city.realrank_status === "LIVE" && <Link href={"/" + city.slug}>View city index</Link>}
      </section>
      {city.catalog_status !== "RETIRED" && (
        <CityForm
          id={id}
          updated={city.updated}
          status={city.catalog_status}
          active={city.source_active}
        />
      )}
      <section className={styles.section}>
        <h2>Audit history</h2>
        {history.length ? (
          <ul className={styles.records}>
            {history.map((a) => (
              <li key={a.id}>
                <strong>
                  {a.previous_status} → {a.catalog_status}
                </strong>
                <p>
                  {a.email} · {changedAt(a.created)}
                </p>
                <p className={styles.detailsText}>{a.reason}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p>No staff decisions recorded.</p>
        )}
      </section>
    </section>
  );
}
