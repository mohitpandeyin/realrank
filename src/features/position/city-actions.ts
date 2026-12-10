"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { ownerCookie, readOwnerSession } from "@/server/auth/paid-onboarding";
import { addIncludedCity, replaceOwnerCity } from "@/server/db/queries/owner-cities";
import { isPaymentToken } from "@/server/payments/session-token";

export async function addCityAction(
  entity: string,
  _previous: { error?: string; added?: boolean; replaced?: boolean },
  form: FormData,
): Promise<{ error?: string; added?: boolean; replaced?: boolean }> {
  const token = (await cookies()).get(ownerCookie)?.value;
  const owner = isPaymentToken(token) ? await readOwnerSession(token) : null;
  const input = z
    .object({ entity: z.uuid(), city: z.uuid(), listing: z.uuid().nullable() })
    .safeParse({ entity, city: form.get("city"), listing: form.get("listing") });
  if (!owner || !input.success) return { error: "Sign in and choose an available city." };
  try {
    const { entity, city, listing } = input.data;
    const error = listing
      ? await replaceOwnerCity(owner.id, entity, listing, city)
      : await addIncludedCity(owner.id, entity, city);
    if (error) return { error };
    revalidatePath("/manage");
    return listing ? { replaced: true } : { added: true };
  } catch {
    return { error: "Couldn’t save the city. Please try again." };
  }
}
