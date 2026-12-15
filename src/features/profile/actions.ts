"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ownerCookie, readOwnerSession } from "@/server/auth/paid-onboarding";
import { canReadProfilePhoto, ownsProfile, saveOwnerProfile } from "@/server/db/queries/profiles";
import { isPaymentToken } from "@/server/payments/session-token";

import {
  prepareProfilePhoto,
  removeProfilePhoto,
  storeProfilePhoto,
} from "@/server/media/profile-photo";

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

  const { id } = input.data;
  const photo = formData.get("photo");
  let photoKey: string | null | undefined;
  try {
    if (photo instanceof File || formData.get("removePhoto") === "yes") {
      if (!(await ownsProfile(owner.id, id)))
        return { error: "You don’t have access to edit this profile." };
      if (photo instanceof File) {
        const image = await prepareProfilePhoto(photo).catch(() => null);
        if (!image) return { error: "We couldn’t process the photo. Choose and adjust it again." };
        try {
          photoKey = await storeProfilePhoto(id, image);
        } catch {
          return { error: "We couldn’t upload your photo. Please try again." };
        }
      } else {
        photoKey = null;
      }
    }
    const result = await saveOwnerProfile(owner.id, id, input.data, photoKey);
    if (result.error) {
      if (photoKey) await removeProfilePhoto(id, photoKey).catch(() => {});
      return { error: result.error };
    }
    await removeProfilePhoto(id, result.previousPhotoKey ?? null).catch(() => {});
    revalidatePath("/manage");
    revalidatePath(`/entity/${result.slug}`);
    revalidatePath("/");
    return { saved: true };
  } catch {
    if (photoKey) {
      // A lost commit response can still mean the photo is live.
      const saved = await canReadProfilePhoto(id, photoKey, owner.id).catch(() => null);
      if (saved === false) await removeProfilePhoto(id, photoKey).catch(() => {});
    }
    return { error: "We couldn’t save your changes. Please try again." };
  }
}
