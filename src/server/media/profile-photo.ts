import "server-only";

import { randomUUID } from "node:crypto";
import sharp from "sharp";
import {
  maxProfilePhotoBytes,
  maxStoredProfilePhotoBytes,
  profilePhotoKey,
  profilePhotoSize,
  profilePhotoUrl,
} from "@/features/profile/photo";
import { deletePrivateImage, writePrivateImage } from "./private-storage";

export async function prepareProfilePhoto(file: File) {
  if (!file.size || file.size > maxProfilePhotoBytes) throw new Error("Invalid photo size");

  const image = sharp(await file.arrayBuffer(), {
    limitInputPixels: 20_000_000,
    failOn: "warning",
  });
  const { format } = await image.metadata();
  if (format !== "jpeg" && format !== "png" && format !== "webp")
    throw new Error("Invalid photo format");

  const optimized = await image
    .clone()
    .rotate()
    .resize(profilePhotoSize, profilePhotoSize, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
  if (optimized.length <= maxStoredProfilePhotoBytes) return optimized;

  const compact = await image
    .rotate()
    .resize(192, 192, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 75 })
    .toBuffer();
  if (compact.length > maxStoredProfilePhotoBytes) throw new Error("Profile photo is too large");
  return compact;
}

export async function storeProfilePhoto(id: string, image: Buffer) {
  const key = profilePhotoKey(id, randomUUID());
  await writePrivateImage(key, image);
  return key;
}

export async function removeProfilePhoto(id: string, key: string | null) {
  if (!key || !profilePhotoUrl(id, key)) return;
  await deletePrivateImage(key);
}
