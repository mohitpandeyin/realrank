import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { can } from "@/features/auth/policy";
import { entityStatus, rankAmount, changedAt } from "@/features/admin-entities/display";
import styles from "@/features/support/Support.module.css";
import { readStaffSession } from "@/server/auth/staff";
import { staffEntities } from "@/server/db/queries/staff-entities";

export default async function AdminEntitiesPage({ searchParams }: PageProps<"/admin/entities">) {
  const staff = await readStaffSession();
  if (!staff) redirect("/admin/access");
  if (!can(staff.role, "moderation:manage")) notFound();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 160) : "";
  const n = Number(params.page);
  const page = Number.isSafeInteger(n) && n > 0 && n <= 100000 ? n : 1;
  const records = await staffEntities(staff.id, q, page);
  const href = (p: number) => "/admin/entities?" + new URLSearchParams({ q, page: String(p) });
  return (
    <section className={styles.page}>
      <header>
        <h1>Entities</h1>
        <p>
          Inspect publication, ownership, coverage and moderation history without directly editing
          Rank total.
        </p>
      </header>
      <form className={styles.form} action="/admin/entities">
        <Field id="entity-search" label="Search entities">
          <Input
            id="entity-search"
            name="q"
            type="search"
            defaultValue={q}
            maxLength={160}
            placeholder="Name, phone, city or entity ID"
          />
        </Field>
        <Button type="submit">Search</Button>
      </form>
      {records.length ? (
        <ul className={styles.records}>
          {records.slice(0, 25).map((e) => (
            <li key={e.id}>
              <small>{entityStatus(e)}</small>
              <p>
                <Link href={`/admin/entities/${e.id}`}>{e.public_name}</Link>
              </p>
              <p>
                {e.cities.join(" · ") || "No active city"} · {rankAmount(e.rank_paise)} Rank total
              </p>
              <small>Updated {changedAt(e.updated)}</small>
            </li>
          ))}
        </ul>
      ) : (
        <p>No matching entities.</p>
      )}
      <nav className={styles.jump} aria-label="Entity pages">
        {page > 1 && <Link href={href(page - 1)}>Previous</Link>}
        {records.length > 25 && <Link href={href(page + 1)}>Next</Link>}
      </nav>
    </section>
  );
}
