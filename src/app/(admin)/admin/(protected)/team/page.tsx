import { sql } from "drizzle-orm";
import { notFound } from "next/navigation";

import { Button } from "@/components/ui/Button";
import { Field, Select } from "@/components/ui/Field";
import { approveStaff } from "@/features/staff/team-actions";
import styles from "@/features/support/Support.module.css";
import { readStaffSession } from "@/server/auth/staff";
import { getDatabase } from "@/server/db/client";

export default async function AdminTeamPage() {
  const staff = await readStaffSession();
  if (staff?.role !== "administrator") notFound();

  const { rows } = await getDatabase().execute<{
    id: string;
    email: string;
    role: string;
    status: string;
  }>(sql`
    SELECT id, email, role, status FROM staff_accounts
    ORDER BY (status = 'PENDING') DESC, created_at DESC LIMIT 100
  `);
  return (
    <section className={styles.page}>
      <h1>Team</h1>
      <ul className={styles.records}>
        {rows.map((person) => (
          <li key={person.id} className={styles.section}>
            <strong>{person.email}</strong>
            {person.status === "PENDING" ? (
              <form className={styles.form} action={approveStaff.bind(null, person.id)}>
                <Field id={`role-${person.id}`} label="Role">
                  <Select id={`role-${person.id}`} name="role" defaultValue="reviewer">
                    <option value="reviewer">Reviewer</option>
                    <option value="finance">Finance</option>
                    <option value="administrator">Administrator</option>
                  </Select>
                </Field>
                <Button variant="primary" type="submit">
                  Approve access
                </Button>
              </form>
            ) : (
              <p>
                {person.role} · {person.status.toLowerCase()}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
