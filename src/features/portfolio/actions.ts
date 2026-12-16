"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { ownerCookie, readOwnerSession } from "@/server/auth/paid-onboarding";
import {
  savePortfolioDraft,
  ProjectPhotoConflict,
  submitPortfolioDraft,
  setPortfolioFeature,
} from "@/server/db/queries/portfolio";
import { isPaymentToken } from "@/server/payments/session-token";
import {
  ownsProjectGallery,
  prepareProjectPhotos,
  startPhotoUpload,
} from "@/server/media/portfolio-photos";
import { projectPhotoPlan } from "./photo-plan";
import { maxPhotoBytes, photoTypes } from "./photo-limits";

const form = z.object({
  id: z.union([z.literal(""), z.uuid()]),
  entityId: z.uuid(),
  cityId: z.union([z.literal(""), z.uuid()]),
  categoryId: z.union([z.literal(""), z.uuid()]),
  typeId: z.union([z.literal(""), z.uuid()]),
  configuration: z.string().regex(/^(?:1RK|[1-4]BHK|4BHK\+)?$/),
  landUseIds: z.array(z.uuid()).max(3),
  purpose: z.enum(["", "SALE", "RENT", "LEASE"]),
  area: z
    .string()
    .trim()
    .regex(/^(?:\d{1,7}(?:\.\d{1,4})?)?$/)
    .refine((value) => !value || Number(value) > 0),
  areaUnit: z.string(),
  title: z.string().trim().min(2).max(180),
  description: z.string().trim().max(2000),
  locality: z.string().trim().max(160),
  price: z
    .string()
    .trim()
    .regex(/^(?:[1-9]\d{0,11})?$/),
});

export async function saveProject(
  _state: { error?: string; saved?: boolean },
  data: FormData,
  photoSelection?: unknown,
): Promise<{ error?: string; saved?: boolean }> {
  const token = (await cookies()).get(ownerCookie)?.value;
  const owner = isPaymentToken(token) ? await readOwnerSession(token) : null;
  if (!owner) return { error: "Sign in again to save your project." };
  const parsed = form.safeParse({
    ...Object.fromEntries(data),
    landUseIds: [...new Set(data.getAll("landUseIds"))],
  });
  if (!parsed.success)
    return { error: "Check the title, location and price. Use whole rupees for the price." };
  const gallery =
    photoSelection === undefined ? undefined : projectPhotoPlan.safeParse(photoSelection);
  if (gallery && !gallery.success)
    return { error: "Check the selected project photos and try again." };
  const { price, cityId, categoryId, typeId, purpose, area, ...input } = parsed.data;
  try {
    const plan = gallery?.data;
    if (plan?.uploads.length && !(await ownsProjectGallery(owner.id, input.entityId)))
      return { error: "This listing is no longer available to edit." };
    const prepared = plan?.uploads.length
      ? await prepareProjectPhotos(owner.id, input.entityId, plan.uploads).catch(() => null)
      : [];
    if (!prepared)
      return { error: "A photo couldn’t be processed. Choose a valid image and try again." };
    const error = await savePortfolioDraft(
      owner.id,
      {
        ...input,
        cityId: cityId || null,
        categoryId: categoryId || null,
        typeId: typeId || null,
        purpose: purpose || null,
        area: area || null,
        price: price ? Number(price) * 100 : null,
      },
      plan && { ...plan, prepared },
    );
    if (error) return { error };
    revalidatePath("/manage");
    return { saved: true };
  } catch (error) {
    if (error instanceof ProjectPhotoConflict) return { error: error.message };
    return { error: "We couldn’t save your draft. Please try again." };
  }
}

export async function submitProject(
  _state: { error?: string },
  data: FormData,
): Promise<{ error?: string }> {
  const itemId = z.uuid().safeParse(data.get("id"));
  const token = (await cookies()).get(ownerCookie)?.value;
  const owner = isPaymentToken(token) ? await readOwnerSession(token) : null;
  if (!owner || !itemId.success) return { error: "Sign in again to submit your draft." };
  try {
    const error = await submitPortfolioDraft(owner.id, itemId.data);
    if (error) return { error };
    revalidatePath("/manage");
    return {};
  } catch {
    return { error: "We couldn’t submit your draft. Please try again." };
  }
}

export async function requestPhotoUpload(details: {
  entityId: string;
  bytes: number;
  mime: string;
}) {
  const token = (await cookies()).get(ownerCookie)?.value;
  const owner = isPaymentToken(token) ? await readOwnerSession(token) : null;
  const input = z
    .object({
      entityId: z.uuid(),
      bytes: z.number().int().min(1).max(maxPhotoBytes),
      mime: z.enum(photoTypes),
    })
    .safeParse(details);
  if (!owner || !input.success)
    return { error: "Choose a JPEG, PNG or WebP photo up to 5 MB." } as const;
  try {
    return await startPhotoUpload(owner.id, input.data.entityId, input.data.bytes, input.data.mime);
  } catch {
    return { error: "Couldn’t prepare this photo for upload." } as const;
  }
}

export async function featureProject(
  entityId: string,
  itemId: string,
  _state: { error?: string; saved?: boolean },
  form: FormData,
): Promise<{ error?: string; saved?: boolean }> {
  const token = (await cookies()).get(ownerCookie)?.value;
  const owner = isPaymentToken(token) ? await readOwnerSession(token) : null;
  const input = z
    .object({ entityId: z.uuid(), itemId: z.uuid(), position: z.enum(["", "1", "2", "3"]) })
    .safeParse({ entityId, itemId, position: form.get("position") });
  if (!owner || !input.success) return { error: "Sign in again to manage featured projects." };
  try {
    const error = await setPortfolioFeature(
      owner.id,
      entityId,
      itemId,
      input.data.position ? Number(input.data.position) : null,
    );
    if (error) return { error };
    revalidatePath("/manage");
    revalidatePath("/entity/[entitySlug]", "page");
    return { saved: true };
  } catch {
    return { error: "Couldn’t update featured projects. Try again." };
  }
}
