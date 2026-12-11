"use server";
import { revalidatePath } from "next/cache";
import { readStaffSession, uuid } from "@/server/auth/staff";
import { decideEntity, type EntityDecision } from "@/server/db/queries/staff-entities";
type State = { error?: string; notice?: string };
export async function updateEntity(
  id: string,
  expected: string,
  _state: State,
  form: FormData,
): Promise<State> {
  const staff = await readStaffSession();
  if (!staff || !uuid.safeParse(id).success) return { error: "Your staff session has expired." };
  const reason = String(form.get("reason") ?? "").trim();
  const decision = String(form.get("decision"));
  if (
    !reason ||
    reason.length > 1000 ||
    !["NOTE", "REQUEST_CHANGES", "SUSPEND", "RESTORE"].includes(decision)
  )
    return { error: "Choose an action and provide a reason." };
  if (!(await decideEntity(staff.id, id, expected, decision as EntityDecision, reason)))
    return { error: "Record changed or action unavailable. Refresh and try again." };
  revalidatePath("/", "layout");
  return { notice: "Decision recorded in audit history." };
}
