import "server-only";

import { randomUUID } from "node:crypto";
import { DeleteObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import sharp from "sharp";
import {
  maxProfilePhotoBytes,
  maxStoredProfilePhotoBytes,
  profilePhotoKey,
  profilePhotoSize,
  profilePhotoUrl,
} from "@/features/profile/photo";
import { privateMediaStorage } from "./private-storage";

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
  const target = privateMediaStorage();
  if (!target) throw new Error("Profile photo storage unavailable");
  const key = profilePhotoKey(id, randomUUID());
  await target.client.send(
    new PutObjectCommand({
      Bucket: target.bucket,
      Key: key,
      Body: image,
      ContentType: "image/webp",
    }),
    { abortSignal: AbortSignal.timeout(8000) },
  );
  return key;
}

export async function removeProfilePhoto(id: string, key: string | null) {
  if (!key || !profilePhotoUrl(id, key)) return;
  const target = privateMediaStorage();
  if (!target) return;
  await target.client.send(new DeleteObjectCommand({ Bucket: target.bucket, Key: key }), {
    abortSignal: AbortSignal.timeout(3000),
  });
}
