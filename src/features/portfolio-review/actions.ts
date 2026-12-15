"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { can } from "@/features/auth/policy";
import { readStaffSession, uuid } from "@/server/auth/staff";
import { decideProjectReview } from "@/server/db/queries/staff-portfolio";

type ReviewState = { error?: string };

export async function reviewProject(
  projectId: string,
  submitted: string,
  _state: ReviewState,
  form: FormData,
): Promise<ReviewState> {
  const staff = await readStaffSession();
  if (!staff || !can(staff.role, "moderation:manage") || !uuid.safeParse(projectId).success) {
    return { error: "Sign in with a staff account that can review projects." };
  }
  const decision = form.get("decision");
  const reason = String(form.get("reason") ?? "").trim();
  if (decision !== "APPROVE" && decision !== "RETURN") {
    return { error: "Choose whether to return or approve this project." };
  }
  if (reason.length > 500 || (decision === "RETURN" && !reason)) {
    return { error: "Enter a reason for returning this project, up to 500 characters." };
  }
  const photos = decision === "APPROVE" ? form.getAll("photos").map(String) : [];
  if (photos.length > 10 || photos.some((photo) => !uuid.safeParse(photo).success)) {
    return { error: "The photo selection is invalid. Refresh and try again." };
  }
  try {
    const saved = await decideProjectReview(
      staff.id,
      projectId,
      submitted,
      decision,
      reason || "Approved after staff review.",
      photos,
    );
    if (!saved) return { error: "This submission is no longer awaiting review." };
  } catch {
    return {
      error:
        "The review couldn’t be saved. Refresh the page and check that the project is still eligible.",
    };
  }
  revalidatePath("/manage");
  revalidatePath("/entity/[entitySlug]", "page");
  revalidatePath("/entity/[entitySlug]/portfolio/[itemSlug]", "page");
  redirect(
    decision === "APPROVE" ? "/admin?review=published" : "/admin?review=returned",
    "replace",
  );
}
