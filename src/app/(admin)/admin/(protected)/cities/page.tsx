import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { can } from "@/features/auth/policy";
import styles from "@/features/support/Support.module.css";
import { readStaffSession } from "@/server/auth/staff";
import { staffCities } from "@/server/db/queries/staff-cities";

export default async function AdminCitiesPage({ searchParams }: PageProps<"/admin/cities">) {
  const staff = await readStaffSession();
  if (!staff) redirect("/admin/access");
  if (!can(staff.role, "moderation:manage")) notFound();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 160) : "";
  const n = Number(params.page);
  const page = Number.isSafeInteger(n) && n > 0 && n <= 100000 ? n : 1;
  const cities = await staffCities(staff.id, q, page);
  const href = (p: number) => "/admin/cities?" + new URLSearchParams({ q, page: String(p) });
  return (
    <section className={styles.page}>
      <header>
        <h1>Cities</h1>
        <p>Review catalogue records and inspect city publication.</p>
      </header>
      <form className={styles.form} action="/admin/cities">
        <Field id="city-search" label="Search cities">
          <Input
            id="city-search"
            name="q"
            type="search"
            defaultValue={q}
            maxLength={160}
            placeholder="City, alias or state"
          />
        </Field>
        <Button type="submit">Search</Button>
      </form>
      {cities.length ? (
        <ul className={styles.records}>
          {cities.slice(0, 25).map((c) => (
            <li key={c.id}>
              <Link href={"/admin/cities/" + c.id}>{c.name}</Link>
              <p>
                {c.state} · {c.catalog_status} · {c.realrank_status}
              </p>
              <small>{c.ranked} ranked entities</small>
            </li>
          ))}
        </ul>
      ) : (
        <p>No matching cities.</p>
      )}
      <nav className={styles.jump} aria-label="City pages">
        {page > 1 && <Link href={href(page - 1)}>Previous</Link>}
        {cities.length > 25 && <Link href={href(page + 1)}>Next</Link>}
      </nav>
    </section>
  );
}
