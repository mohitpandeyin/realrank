"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { ownerCookie, readOwnerSession } from "@/server/auth/paid-onboarding";
import { addIncludedCity } from "@/server/db/queries/owner-cities";
import { isPaymentToken } from "@/server/payments/session-token";

export async function addCityAction(
  entity: string,
  _previous: { error?: string; added?: boolean },
  form: FormData,
): Promise<{ error?: string; added?: boolean }> {
  const token = (await cookies()).get(ownerCookie)?.value;
  const owner = isPaymentToken(token) ? await readOwnerSession(token) : null;
  const input = z
    .object({ entity: z.uuid(), city: z.uuid() })
    .safeParse({ entity, city: form.get("city") });
  if (!owner || !input.success) return { error: "Sign in and choose an available city." };
  try {
    const error = await addIncludedCity(owner.id, input.data.entity, input.data.city);
    if (error) return { error };
    revalidatePath("/manage");
    return { added: true };
  } catch {
    return { error: "Couldn’t add the city. Please try again." };
  }
}
