import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { can } from "@/features/auth/policy";
import { rankAmount, changedAt } from "@/features/admin-entities/display";
import styles from "@/features/support/Support.module.css";
import { readStaffSession } from "@/server/auth/staff";
import { staffPayments } from "@/server/db/queries/staff-payments";

export default async function AdminPaymentsPage({ searchParams }: PageProps<"/admin/payments">) {
  const staff = await readStaffSession();
  if (!staff) redirect("/admin/access");
  if (!can(staff.role, "payment:reconcile")) notFound();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 160) : "";
  const n = Number(params.page);
  const page = Number.isSafeInteger(n) && n > 0 && n <= 100000 ? n : 1;
  const records = await staffPayments(staff.id, q, page);
  const href = (p: number) => "/admin/payments?" + new URLSearchParams({ q, page: String(p) });
  return (
    <section className={styles.page}>
      <header>
        <h1>Payments</h1>
        <p>Reconcile gateway state with immutable allocations and explicit reversals.</p>
      </header>
      <form className={styles.form} action="/admin/payments">
        <Field id="payment-search" label="Search payments">
          <Input
            id="payment-search"
            name="q"
            type="search"
            defaultValue={q}
            maxLength={160}
            placeholder="Payment, order, entity or gateway reference"
          />
        </Field>
        <Button type="submit">Search</Button>
      </form>
      {records.length ? (
        <ul className={styles.records}>
          {records.slice(0, 25).map((e) => (
            <li key={e.id}>
              <small>
                {e.status} · {e.review ?? "Unreviewed"}{" "}
                {e.needs_review && " · Gateway evidence needs review"}
              </small>
              <p>
                <Link href={`/admin/payments/${e.id}`}>{e.gateway_order_id}</Link>
              </p>
              <p>
                {e.entity_name ?? "Unnamed entity"} · {rankAmount(e.gross ?? e.quoted)}{" "}
                {e.gross ? "captured" : "quoted"}
              </p>
              <small>Updated {changedAt(e.updated)}</small>
            </li>
          ))}
        </ul>
      ) : (
        <p>No matching payments.</p>
      )}
      <nav className={styles.jump} aria-label="Payment pages">
        {page > 1 && <Link href={href(page - 1)}>Previous</Link>}
        {records.length > 25 && <Link href={href(page + 1)}>Next</Link>}
      </nav>
    </section>
  );
}
