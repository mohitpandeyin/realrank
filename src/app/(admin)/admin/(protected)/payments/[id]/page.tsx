import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { can } from "@/features/auth/policy";
import { rankAmount, changedAt } from "@/features/admin-entities/display";
import { PaymentForm } from "@/features/admin-payments/PaymentForm";
import styles from "@/features/support/Support.module.css";
import { readStaffSession, uuid } from "@/server/auth/staff";
import { staffPayment, paymentActivity } from "@/server/db/queries/staff-payments";
const labels = {
  RECONCILED: "Reconciled",
  ESCALATED: "Escalated",
  REFUND_REQUESTED: "Refund review requested",
};
export default async function AdminPaymentPage({ params }: PageProps<"/admin/payments/[id]">) {
  const staff = await readStaffSession();
  if (!staff) redirect("/admin/access");
  if (!can(staff.role, "payment:reconcile")) notFound();
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const p = await staffPayment(staff.id, id);
  if (!p) notFound();
  const history = await paymentActivity(staff.id, id);
  return (
    <section className={styles.page}>
      <header>
        <Link href="/admin/payments">Back to payments</Link>
        <h1>Payment</h1>
        <p>
          {p.gateway_order_id} · {p.status}
        </p>
        <small>{id}</small>
      </header>
      <section className={styles.section}>
        <h2>Details</h2>
        <p>Entity: {p.entity_name ?? "Not yet assigned"}</p>
        <p>
          Checkout: {p.checkout_id} · {p.checkout_status}
        </p>
        <p>Purpose: {p.intent}</p>
        <p>Gateway payment: {p.gateway_payment_id ?? "Not received"}</p>
        <p>
          Quoted: {rankAmount(p.quoted)} · Captured:{" "}
          {p.gross ? rankAmount(p.gross) : "Not captured"}
        </p>
        <p>Captured at: {p.captured ? changedAt(p.captured) : "—"}</p>
        <p>Refund state: {p.refund_state}</p>
        <p>Review: {p.review ? labels[p.review] : "Unreviewed"}</p>
        <h2>Allocations</h2>
        {p.allocations.length ? (
          <ul className={styles.records}>
            {p.allocations.map((a) => (
              <li key={a.id}>
                <strong>
                  {a.purpose} · {rankAmount(a.amount)}
                </strong>
                <p>{a.reference}</p>
                <p>
                  Net Rank credit: {rankAmount(a.rank)}
                  {a.slot !== null && " · Paid city slot " + a.slot}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p>No allocations.</p>
        )}
        <h2>Gateway evidence (latest 50 events)</h2>
        {p.events.length ? (
          <ul className={styles.records}>
            {p.events.map((e) => (
              <li key={e.id}>
                <strong>{e.type}</strong>
                <p>
                  {e.id} · {changedAt(e.received)}
                </p>
                <p>
                  {e.valid ? "Signature verified" : "Invalid signature"} ·{" "}
                  {e.needsReview
                    ? "Needs finance review"
                    : e.processed
                      ? "Processed"
                      : "Not processed"}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p>No matching gateway events.</p>
        )}
      </section>
      <PaymentForm
        id={id}
        updated={p.updated}
        version={p.version}
        refund={
          p.status === "CAPTURED" &&
          p.refund_state === "NONE" &&
          !history.some((a) => a.action === "REFUND_REQUESTED")
        }
      />
      <section className={styles.section}>
        <h2>Audit history</h2>
        {history.length ? (
          <ul className={styles.records}>
            {history.map((a) => (
              <li key={a.id}>
                <strong>{labels[a.action]}</strong>
                <p>
                  {a.email} · {changedAt(a.created)} · {a.payment_status}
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
