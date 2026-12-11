"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ownerCookie, readOwnerSession } from "@/server/auth/paid-onboarding";
import { isPaymentToken } from "@/server/payments/session-token";
import { saveSocialLink } from "@/server/db/queries/social-links";
import { socialPlatforms, safeSocialUrl } from "./social-links";

type State = { error?: string; saved?: boolean };
export async function updateSocialLink(
  entityId: string,
  linkId: string | null,
  _state: State,
  form: FormData,
): Promise<State> {
  const token = (await cookies()).get(ownerCookie)?.value;
  const owner = isPaymentToken(token) ? await readOwnerSession(token) : null;
  if (
    !owner ||
    !z.uuid().safeParse(entityId).success ||
    (linkId && !z.uuid().safeParse(linkId).success)
  )
    return { error: "Sign in to edit your links." };
  const remove = form.get("decision") === "REMOVE";
  const input = z
    .object({
      platform: z.enum(socialPlatforms),
      label: z.string().trim().min(1).max(80),
      url: z.string().trim().max(2048),
    })
    .safeParse({ platform: form.get("platform"), label: form.get("label"), url: form.get("url") });
  if (!remove && (!input.success || !safeSocialUrl(input.data.url)))
    return { error: "Enter a label and a valid HTTPS link." };
  try {
    const result = await saveSocialLink(
      owner.id,
      entityId,
      remove ? null : input.success ? { ...input.data, id: linkId ?? "" } : null,
      linkId,
    );
    if (result.error) return { error: result.error };
    revalidatePath("/manage");
    revalidatePath("/entity/" + result.slug);
    return { saved: true };
  } catch {
    return { error: "Couldn’t save the link. Check whether it already exists." };
  }
}
