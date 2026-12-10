"use server";

import { revalidatePath } from "next/cache";

import { readStaffSession, uuid } from "@/server/auth/staff";
import { updateSupportTicket } from "@/server/db/queries/staff-support";
import type { TicketStatus } from "@/server/db/queries/staff-support";

import { isTicketStatus } from "./options";

type UpdateState = { error?: string; notice?: string };

export async function updateTicket(
  id: string,
  expected: TicketStatus,
  _state: UpdateState,
  form: FormData,
): Promise<UpdateState> {
  const staff = await readStaffSession();
  if (!staff || !uuid.safeParse(id).success) return { error: "Your staff session has expired." };
  const status = form.get("status");
  const note = String(form.get("note") ?? "").trim();
  if (!isTicketStatus(status) || (status === expected && !note) || note.length > 1000) {
    return { error: "Choose a new status or add an internal note." };
  }
  if (status === "RESOLVED" && !note) return { error: "Add a resolution note." };
  if (!(await updateSupportTicket(staff, id, expected, status, note || null))) {
    return { error: "This ticket changed or is unavailable. Refresh the page and try again." };
  }
  revalidatePath(`/admin/support/${id}`);
  revalidatePath("/admin/support");
  return { notice: "Ticket updated." };
}
