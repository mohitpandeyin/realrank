import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import styles from "@/features/support/Support.module.css";
import { readStaffSession } from "@/server/auth/staff";
import { teamMembers } from "@/server/db/queries/staff-team";

export default async function AdminTeamPage({ searchParams }: PageProps<"/admin/team">) {
  const staff = await readStaffSession();
  if (staff?.role !== "administrator") notFound();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 160) : "";
  const n = Number(params.page);
  const page = Number.isSafeInteger(n) && n > 0 && n <= 100000 ? n : 1;
  const status =
    params.status === "PENDING" || params.status === "ACTIVE" || params.status === "DISABLED"
      ? params.status
      : null;
  const members = await teamMembers(staff.id, q, page, status);
  const href = (p: number) =>
    "/admin/team?" + new URLSearchParams({ q, page: String(p), status: status ?? "" });
  return (
    <section className={styles.page}>
      <header>
        <h1>Team</h1>
        <p>Review access requests and manage staff roles.</p>
      </header>
      <form className={styles.form} action="/admin/team">
        <Field id="staff-search" label="Search team">
          <Input
            id="staff-search"
            name="q"
            type="search"
            defaultValue={q}
            maxLength={160}
            placeholder="Work email"
          />
        </Field>
        <Field id="staff-status" label="Status">
          <Select id="staff-status" name="status" defaultValue={status ?? ""}>
            <option value="">All statuses</option>
            <option value="PENDING">Pending</option>
            <option value="ACTIVE">Active</option>
            <option value="DISABLED">Disabled</option>
          </Select>
        </Field>
        <Button type="submit">Search</Button>
      </form>
      {members.length ? (
        <ul className={styles.records}>
          {members.slice(0, 25).map((m) => (
            <li key={m.id}>
              <Link href={"/admin/team/" + m.id}>{m.email}</Link>
              <p>
                {m.role} · {m.status}
                {m.id === staff.id && " · You"}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p>No matching staff accounts.</p>
      )}
      <nav className={styles.jump} aria-label="Team pages">
        {page > 1 && <Link href={href(page - 1)}>Previous</Link>}
        {members.length > 25 && <Link href={href(page + 1)}>Next</Link>}
      </nav>
    </section>
  );
}
