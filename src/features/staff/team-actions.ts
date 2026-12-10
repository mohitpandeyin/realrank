"use server";

import { sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { readStaffSession, uuid } from "@/server/auth/staff";
import { getDatabase } from "@/server/db/client";

export async function approveStaff(id: string, form: FormData) {
  const staff = await readStaffSession();
  const role = z.enum(["reviewer", "finance", "administrator"]).safeParse(form.get("role"));
  if (staff?.role !== "administrator" || !role.success || !uuid.safeParse(id).success) return;

  await getDatabase().execute(sql`
    WITH approved AS (
      UPDATE staff_accounts pending SET role = ${role.data}, status = 'ACTIVE'
      WHERE pending.id = ${id}::uuid AND pending.status = 'PENDING' AND pending.id <> ${staff.id}::uuid
        AND EXISTS (SELECT 1 FROM staff_accounts actor
          WHERE actor.id = ${staff.id}::uuid AND actor.role = 'administrator' AND actor.status = 'ACTIVE')
      RETURNING pending.id, pending.role
    )
    INSERT INTO staff_access_decisions (staff_id, decided_by, role)
    SELECT approved.id, ${staff.id}::uuid, approved.role FROM approved
  `);
  revalidatePath("/admin/team");
}
