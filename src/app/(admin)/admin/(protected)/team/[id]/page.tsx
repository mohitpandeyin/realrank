import Link from "next/link";
import { notFound } from "next/navigation";
import { changedAt } from "@/features/admin-entities/display";
import { TeamForm } from "@/features/staff/TeamForm";
import styles from "@/features/support/Support.module.css";
import { readStaffSession, uuid } from "@/server/auth/staff";
import { teamMember, teamActivity } from "@/server/db/queries/staff-team";

const labels = {
  APPROVE: "Approved",
  REJECT: "Rejected",
  REQUEST_INFO: "Information requested",
  CHANGE_ROLE: "Role changed",
  DISABLE: "Disabled",
  REACTIVATE: "Reactivated",
  REQUIRE_SIGN_IN: "Fresh sign-in required",
};
export default async function AdminTeamRecordPage({ params }: PageProps<"/admin/team/[id]">) {
  const staff = await readStaffSession();
  if (staff?.role !== "administrator") notFound();
  const { id } = await params;
  if (!uuid.safeParse(id).success) notFound();
  const person = await teamMember(staff.id, id);
  if (!person) notFound();
  const history = await teamActivity(staff.id, id);
  return (
    <section className={styles.page}>
      <header>
        <Link href="/admin/team">Back to team</Link>
        <h1>{person.email}</h1>
        <p>
          {person.role} · {person.status}
        </p>
      </header>
      {id === staff.id ? (
        <p>Another administrator must manage your access.</p>
      ) : (
        <TeamForm id={id} updated={person.updated} role={person.role} status={person.status} />
      )}
      <section className={styles.section}>
        <h2>Audit history</h2>
        {history.length ? (
          <ul className={styles.records}>
            {history.map((a) => (
              <li key={a.id}>
                <strong>
                  {labels[a.action]} · {a.role} · {a.status}
                </strong>
                <p>
                  {a.email} · {changedAt(a.created)}
                </p>
                {a.reason && <p className={styles.detailsText}>{a.reason}</p>}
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
