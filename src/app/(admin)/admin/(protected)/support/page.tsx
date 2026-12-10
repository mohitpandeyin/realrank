import Link from "next/link";
import { redirect } from "next/navigation";

import { issueTypes, isTicketStatus, ticketStatuses } from "@/features/support/options";
import styles from "@/features/support/Support.module.css";
import { readStaffSession } from "@/server/auth/staff";
import { supportQueue } from "@/server/db/queries/staff-support";

export default async function AdminSupportPage({ searchParams }: PageProps<"/admin/support">) {
  const staff = await readStaffSession();
  if (!staff) redirect("/admin/access");

  const { status } = await searchParams;
  const selected = isTicketStatus(status) ? status : "OPEN";
  const tickets = await supportQueue(staff, selected);
  return (
    <section className={styles.page}>
      <h1>Support</h1>
      <nav aria-label="Ticket status" className={styles.jump}>
        {Object.entries(ticketStatuses).map(([value, label]) => (
          <Link
            key={value}
            href={`/admin/support?status=${value}`}
            aria-current={selected === value ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      {tickets.length ? (
        <ul className={styles.records}>
          {tickets.map((ticket) => (
            <li key={ticket.id}>
              <Link href={`/admin/support/${ticket.id}`}>{issueTypes[ticket.issue_type]}</Link>
              <p>
                <time dateTime={ticket.created_at.toISOString()}>
                  {new Intl.DateTimeFormat("en-IN", {
                    dateStyle: "medium",
                    timeZone: "Asia/Kolkata",
                  }).format(ticket.created_at)}
                </time>
              </p>
              <small>RR-SUP-{ticket.id.toUpperCase()}</small>
            </li>
          ))}
        </ul>
      ) : (
        <p>No tickets with this status.</p>
      )}
    </section>
  );
}
