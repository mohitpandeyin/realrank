import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { issueTypes, ticketStatuses } from "@/features/support/options";
import styles from "@/features/support/Support.module.css";
import { TicketForm } from "@/features/support/TicketForm";
import { readStaffSession, uuid } from "@/server/auth/staff";
import { supportActivity, supportTicket } from "@/server/db/queries/staff-support";

export default async function AdminSupportRecordPage({ params }: PageProps<"/admin/support/[id]">) {
  const staff = await readStaffSession();
  if (!staff) redirect("/admin/access");
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();

  const ticket = await supportTicket(staff, id);
  if (!ticket) notFound();
  const activity = await supportActivity(staff, id);
  return (
    <section className={styles.page}>
      <header>
        <Link href="/admin/support">Back to support</Link>
        <h1>{issueTypes[ticket.issue_type]}</h1>
        <small>RR-SUP-{ticket.id.toUpperCase()}</small>
      </header>
      <div className={styles.section}>
        <p className={styles.detailsText}>{ticket.description}</p>
        <p>Reply number {ticket.reply_phone}</p>
        {ticket.order_reference && <p>Order {ticket.order_reference}</p>}
        {ticket.object_key && (
          <a href={`/api/admin/support/${ticket.id}/screenshot`}>Download screenshot</a>
        )}
      </div>
      <TicketForm key={ticket.status} id={id} status={ticket.status} />
      <section className={styles.section}>
        <h2>Activity</h2>
        {activity.length ? (
          <ul className={styles.records}>
            {activity.map((entry) => (
              <li key={entry.id}>
                <strong>{ticketStatuses[entry.status]}</strong>
                <p>
                  {entry.email} ·{" "}
                  {new Intl.DateTimeFormat("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                    timeZone: "Asia/Kolkata",
                  }).format(entry.created_at)}
                </p>
                {entry.note && <p className={styles.detailsText}>{entry.note}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p>No staff updates yet.</p>
        )}
      </section>
    </section>
  );
}
