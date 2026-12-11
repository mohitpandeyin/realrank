"use server";

import { revalidatePath } from "next/cache";
import { readStaffSession, uuid } from "@/server/auth/staff";
import { decideCity, type CatalogDecision } from "@/server/db/queries/staff-cities";

type State = { error?: string; notice?: string };
export async function updateCity(
  id: string,
  updated: string,
  _state: State,
  form: FormData,
): Promise<State> {
  const staff = await readStaffSession();
  if (!staff || !uuid.safeParse(id).success) return { error: "Your staff session has expired." };
  const decision = String(form.get("decision"));
  const reason = String(form.get("reason") ?? "").trim();
  if (!["AVAILABLE", "REVIEW", "BLOCKED"].includes(decision) || !reason || reason.length > 1000)
    return { error: "Choose a catalogue status and provide a reason." };
  if (!(await decideCity(staff.id, id, updated, decision as CatalogDecision, reason)))
    return {
      error:
        "City changed, is ineligible, or has an opening payment awaiting completion. Refresh and try again.",
    };
  revalidatePath("/admin/cities");
  revalidatePath("/admin/cities/" + id);
  return {
    notice: "Catalogue decision recorded. Existing city publication and Rank are preserved.",
  };
}
