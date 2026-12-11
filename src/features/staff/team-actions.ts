"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { readStaffSession, uuid } from "@/server/auth/staff";
import { decideStaff } from "@/server/db/queries/staff-team";

type State = { error?: string; notice?: string };
export async function updateStaff(
  id: string,
  updated: string,
  _state: State,
  form: FormData,
): Promise<State> {
  const staff = await readStaffSession();
  const role = z.enum(["reviewer", "finance", "administrator"]).safeParse(form.get("role"));
  const decision = z
    .enum([
      "APPROVE",
      "REJECT",
      "REQUEST_INFO",
      "CHANGE_ROLE",
      "DISABLE",
      "REACTIVATE",
      "REQUIRE_SIGN_IN",
    ])
    .safeParse(form.get("decision"));
  const reason = String(form.get("reason") ?? "").trim();
  if (staff?.role !== "administrator" || !uuid.safeParse(id).success)
    return { error: "Administrator access is required." };
  if (!role.success || !decision.success || !reason || reason.length > 1000)
    return { error: "Choose an action and role and provide a reason." };
  if (!(await decideStaff(staff.id, id, updated, decision.data, role.data, reason)))
    return { error: "The action is unavailable or the record changed. Refresh and try again." };
  revalidatePath("/admin/team");
  revalidatePath("/admin/team/" + id);
  return { notice: "Staff decision recorded." };
}
