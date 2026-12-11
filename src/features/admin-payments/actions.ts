"use server";
import { revalidatePath } from "next/cache";
import { readStaffSession, uuid } from "@/server/auth/staff";
import { decidePayment, type PaymentDecision } from "@/server/db/queries/staff-payments";
type State = { error?: string; notice?: string };
export async function updatePayment(
  id: string,
  updated: string,
  version: string | null,
  _state: State,
  form: FormData,
): Promise<State> {
  const staff = await readStaffSession();
  if (!staff || !uuid.safeParse(id).success) return { error: "Your staff session has expired." };
  const action = String(form.get("decision"));
  const reason = String(form.get("reason") ?? "").trim();
  if (
    !reason ||
    reason.length > 1000 ||
    !["RECONCILED", "ESCALATED", "REFUND_REQUESTED"].includes(action)
  )
    return { error: "Choose an action and provide evidence." };
  if (!(await decidePayment(staff.id, id, updated, version, action as PaymentDecision, reason)))
    return { error: "Record changed or action unavailable. Refresh and try again." };
  revalidatePath("/admin/payments");
  revalidatePath("/admin/payments/" + id);
  return { notice: "Decision recorded in audit history. No money or Rank credit was changed." };
}
