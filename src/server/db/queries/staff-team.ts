import "server-only";
import { sql } from "drizzle-orm";
import { getDatabase } from "@/server/db/client";
import type { StaffRole } from "@/server/auth/staff";

export type TeamAction =
  | "APPROVE"
  | "REJECT"
  | "REQUEST_INFO"
  | "CHANGE_ROLE"
  | "DISABLE"
  | "REACTIVATE"
  | "REQUIRE_SIGN_IN";
type StaffStatus = "PENDING" | "ACTIVE" | "DISABLED";
type Member = { id: string; email: string; role: StaffRole; status: StaffStatus; updated: string };
const authorized = (actor: string) =>
  sql`EXISTS (SELECT 1 FROM staff_accounts WHERE id=${actor}::uuid AND role='administrator' AND status='ACTIVE')`;

export async function teamMembers(
  actor: string,
  search: string,
  page: number,
  status: StaffStatus | null = null,
) {
  return (
    await getDatabase().execute<Member>(sql`
    SELECT id,email,role,status,updated_at::text AS updated FROM staff_accounts
    WHERE ${authorized(actor)} AND strpos(lower(email),lower(${search}))>0 AND (${status}::text IS NULL OR staff_accounts.status=${status})
    ORDER BY (status='PENDING') DESC,created_at DESC,id LIMIT 26 OFFSET ${(page - 1) * 25}
  `)
  ).rows;
}
export async function teamMember(actor: string, id: string) {
  return (
    (
      await getDatabase().execute<Member>(sql`
    SELECT id,email,role,status,updated_at::text AS updated FROM staff_accounts WHERE id=${id}::uuid AND ${authorized(actor)}
  `)
    ).rows[0] ?? null
  );
}
export async function teamActivity(actor: string, id: string) {
  return (
    await getDatabase().execute<{
      id: string;
      action: TeamAction;
      role: StaffRole;
      status: StaffStatus;
      reason: string | null;
      email: string;
      created: string;
    }>(sql`
    SELECT a.id,a.action,a.role,a.status,a.reason,s.email,a.created_at::text AS created
    FROM staff_access_decisions a JOIN staff_accounts s ON s.id=a.decided_by
    WHERE a.staff_id=${id}::uuid AND ${authorized(actor)} ORDER BY a.created_at DESC,a.id DESC
  `)
  ).rows;
}

export async function decideStaff(
  actor: string,
  id: string,
  expected: string,
  action: TeamAction,
  role: StaffRole,
  reason: string,
) {
  if (
    actor === id ||
    !reason.trim() ||
    reason.trim().length > 1000 ||
    !["reviewer", "finance", "administrator"].includes(role)
  )
    return false;
  return getDatabase().transaction(async (tx) => {
    // Serializes changes to the staff roster; actors' active administrator roles are checked under lock.
    await tx.execute(sql`SELECT pg_advisory_xact_lock(41852716)`);
    if (
      !(
        await tx.execute(
          sql`SELECT 1 FROM staff_accounts WHERE id=${actor}::uuid AND status='ACTIVE' AND role='administrator' FOR SHARE`,
        )
      ).rows.length
    )
      return false;
    const person = (
      await tx.execute<{ role: StaffRole; status: StaffStatus }>(sql`
      SELECT role,status FROM staff_accounts WHERE id=${id}::uuid AND updated_at=${expected}::timestamptz FOR UPDATE
    `)
    ).rows[0];
    if (!person) return false;
    const allowed: Record<StaffStatus, TeamAction[]> = {
      PENDING: ["APPROVE", "REJECT", "REQUEST_INFO"],
      ACTIVE: ["CHANGE_ROLE", "DISABLE", "REQUIRE_SIGN_IN"],
      DISABLED: ["REACTIVATE"],
    };
    if (!allowed[person.status].includes(action)) return false;
    const nextStatus =
      action === "APPROVE" || action === "REACTIVATE"
        ? "ACTIVE"
        : action === "REJECT" || action === "DISABLE"
          ? "DISABLED"
          : person.status;
    const nextRole =
      action === "APPROVE" || action === "CHANGE_ROLE" || action === "REACTIVATE"
        ? role
        : person.role;
    if (action === "CHANGE_ROLE" && nextRole === person.role) return false;
    // Invalidate any existing privileged token after every access-changing action.
    await tx.execute(sql`UPDATE staff_accounts SET role=${nextRole},status=${nextStatus},
      session_valid_after=CASE WHEN ${action}='REQUEST_INFO' THEN session_valid_after ELSE clock_timestamp() END WHERE id=${id}::uuid`);
    await tx.execute(sql`INSERT INTO staff_access_decisions(staff_id,decided_by,action,role,previous_role,status,previous_status,reason)
      VALUES(${id}::uuid,${actor}::uuid,${action},${nextRole},${person.role},${nextStatus},${person.status},${reason.trim()})`);
    return true;
  });
}
