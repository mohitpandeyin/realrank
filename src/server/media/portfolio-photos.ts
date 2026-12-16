import "server-only";

import { randomUUID } from "node:crypto";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { sql } from "drizzle-orm";
import sharp from "sharp";
import { maxPhotoBytes } from "@/features/portfolio/photo-limits";
import { getDatabase } from "@/server/db/client";

import { privateMediaStorage } from "./private-storage";

import type { PreparedProjectPhoto } from "@/features/portfolio/photo-plan";

export async function ownsProjectGallery(ownerId: string, entityId: string) {
  const result = await getDatabase().execute(sql`
    SELECT 1 FROM entities WHERE id = ${entityId}::uuid AND owner_account_id = ${ownerId}::uuid
  `);
  return result.rows.length > 0;
}

function pendingKey(ownerId: string, entityId: string, uploadId: string) {
  return `pending/project-edit/${entityId}/${ownerId}/${uploadId}`;
}

export async function startPhotoUpload(
  ownerId: string,
  entityId: string,
  size: number,
  type: string,
) {
  const target = privateMediaStorage();
  if (!target) return { error: "Photo storage is unavailable." } as const;
  if (!(await ownsProjectGallery(ownerId, entityId)))
    return { error: "This listing is no longer available to edit." } as const;

  const uploadId = randomUUID();
  const url = await getSignedUrl(
    target.client,
    new PutObjectCommand({
      Bucket: target.bucket,
      Key: pendingKey(ownerId, entityId, uploadId),
      ContentLength: size,
      ContentType: type,
    }),
    { expiresIn: 120, signableHeaders: new Set(["content-type", "content-length"]) },
  );
  return { uploadId, url } as const;
}

export async function prepareProjectPhotos(ownerId: string, entityId: string, uploads: string[]) {
  const target = privateMediaStorage();
  if (!target) throw new Error("Photo storage is unavailable.");
  const Bucket = target.bucket;
  const photos: PreparedProjectPhoto[] = [];
  for (const id of uploads) {
    const source = await target.client.send(
      new GetObjectCommand({
        Bucket,
        Key: pendingKey(ownerId, entityId, id),
        Range: `bytes=0-${maxPhotoBytes}`,
      }),
      { abortSignal: AbortSignal.timeout(8000) },
    );
    const total = Number(source.ContentRange?.split("/")[1] ?? source.ContentLength);
    if (!source.Body || !Number.isSafeInteger(total) || total < 1 || total > maxPhotoBytes) {
      if (source.Body && "destroy" in source.Body) source.Body.destroy();
      throw new Error("Invalid project photo size.");
    }
    const image = sharp(await source.Body.transformToByteArray(), {
      limitInputPixels: 40_000_000,
      failOn: "warning",
    });
    const { format } = await image.metadata();
    if (format !== "jpeg" && format !== "png" && format !== "webp")
      throw new Error("Invalid project photo format.");
    const { data, info } = await image
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
    const key = `portfolio/${entityId}/${randomUUID()}.webp`;
    await target.client.send(
      new PutObjectCommand({
        Bucket,
        Key: key,
        ContentType: "image/webp",
        Body: data,
      }),
      { abortSignal: AbortSignal.timeout(8000) },
    );
    photos.push({ id, key, width: info.width, height: info.height });
  }
  return photos;
}

export async function portfolioPhotoKey(id: string, ownerId: string | null) {
  const media = (
    await getDatabase().execute<{ key: string }>(sql`
    SELECT m.storage_object_key AS key FROM portfolio_item_media m
    JOIN portfolio_items p ON p.id = m.portfolio_item_id JOIN entities e ON e.id = p.entity_id
    WHERE m.id = ${id}::uuid AND m.storage_object_key LIKE 'portfolio/%'
      AND ((e.owner_account_id = ${ownerId}::uuid AND m.moderation_status IN ('PENDING', 'APPROVED'))
        OR (m.moderation_status = 'APPROVED' AND p.publication_status = 'PUBLISHED'
          AND p.moderation_status = 'APPROVED' AND e.publication_status = 'PUBLISHED' AND e.moderation_status = 'APPROVED'))
  `)
  ).rows[0];
  return media?.key ?? null;
}

export async function photoUrl(id: string, ownerId: string | null) {
  const target = privateMediaStorage();
  if (!target) return null;
  const key = await portfolioPhotoKey(id, ownerId);
  return key
    ? getSignedUrl(target.client, new GetObjectCommand({ Bucket: target.bucket, Key: key }), {
        expiresIn: 60,
      })
    : null;
}
