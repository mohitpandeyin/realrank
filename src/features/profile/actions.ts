"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ownerCookie, readOwnerSession } from "@/server/auth/paid-onboarding";
import { saveOwnerProfile } from "@/server/db/queries/profiles";
import { isPaymentToken } from "@/server/payments/session-token";

const formSchema = z.object({
  id: z.uuid(),
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(240),
  categories: z.array(z.uuid()).min(1).max(3),
});

type SaveState = { error?: string; saved?: boolean };

export async function saveProfile(_state: SaveState, formData: FormData): Promise<SaveState> {
  const token = (await cookies()).get(ownerCookie)?.value;
  const owner = isPaymentToken(token) ? await readOwnerSession(token) : null;
  if (!owner) return { error: "Your session has expired. Sign in again to save changes." };

  const input = formSchema.safeParse({
    id: formData.get("id"),
    name: formData.get("name"),
    description: formData.get("description"),
    categories: [...new Set(formData.getAll("categories"))],
  });
  if (!input.success) {
    return { error: "Enter a valid name and description, and choose one to three categories." };
  }

  try {
    const result = await saveOwnerProfile(owner.id, input.data.id, input.data);
    if (result.error) return { error: result.error };
    revalidatePath("/manage");
    revalidatePath(`/entity/${result.slug}`);
    revalidatePath("/");
    return { saved: true };
  } catch {
    return { error: "We couldn’t save your changes. Please try again." };
  }
}
