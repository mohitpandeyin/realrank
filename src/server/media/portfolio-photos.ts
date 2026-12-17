import "server-only";

import { randomUUID } from "node:crypto";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { sql } from "drizzle-orm";
import sharp from "sharp";
import { maxPhotoBytes, photoTypes } from "@/features/portfolio/photo-limits";
import { getDatabase } from "@/server/db/client";

import { localProjectUploadUrl } from "./local-project-upload";
import {
  deletePrivateImage,
  localMediaDirectory,
  privateMediaStorage,
  readPrivateImage,
  writePrivateImage,
} from "./private-storage";

import type { PreparedProjectPhoto } from "@/features/portfolio/photo-plan";

export async function ownsProjectGallery(ownerId: string, entityId: string) {
  const result = await getDatabase().execute(sql`
    SELECT 1 FROM entities WHERE id = ${entityId}::uuid AND owner_account_id = ${ownerId}::uuid
  `);
  return result.rows.length > 0;
}

export function pendingProjectPhotoKey(ownerId: string, entityId: string, uploadId: string) {
  return `pending/project-edit/${entityId}/${ownerId}/${uploadId}`;
}

export async function startPhotoUpload(
  ownerId: string,
  entityId: string,
  size: number,
  type: (typeof photoTypes)[number],
) {
  const target = privateMediaStorage();
  if (!target && !localMediaDirectory()) return { error: "Photo storage is unavailable." } as const;
  if (!(await ownsProjectGallery(ownerId, entityId)))
    return { error: "This listing is no longer available to edit." } as const;

  const uploadId = randomUUID();
  const localUrl = localProjectUploadUrl({ ownerId, entityId, uploadId, size, type });
  if (localUrl) return { uploadId, url: localUrl } as const;
  if (!target) return { error: "Photo storage is unavailable." } as const;
  const url = await getSignedUrl(
    target.client,
    new PutObjectCommand({
      Bucket: target.bucket,
      Key: pendingProjectPhotoKey(ownerId, entityId, uploadId),
      ContentLength: size,
      ContentType: type,
    }),
    { expiresIn: 120, signableHeaders: new Set(["content-type", "content-length"]) },
  );
  return { uploadId, url } as const;
}

export async function prepareProjectPhotos(ownerId: string, entityId: string, uploads: string[]) {
  const target = privateMediaStorage();
  const local = localMediaDirectory();
  if (!target && !local) throw new Error("Photo storage is unavailable.");
  const photos: PreparedProjectPhoto[] = [];
  for (const id of uploads) {
    const key = pendingProjectPhotoKey(ownerId, entityId, id);
    const bytes = local
      ? await readPrivateImage(key).then((body) => (body ? new Response(body).arrayBuffer() : null))
      : await readR2Source(target!, key);
    if (!bytes || !bytes.byteLength || bytes.byteLength > maxPhotoBytes)
      throw new Error("Invalid project photo size.");
    const image = sharp(bytes, {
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
    const processedKey = `portfolio/${entityId}/${randomUUID()}.webp`;
    await writePrivateImage(processedKey, data);
    photos.push({ id, key: processedKey, width: info.width, height: info.height });
  }
  return photos;
}

async function readR2Source(
  target: NonNullable<ReturnType<typeof privateMediaStorage>>,
  key: string,
) {
  const source = await target.client.send(
    new GetObjectCommand({
      Bucket: target.bucket,
      Key: key,
      Range: `bytes=0-${maxPhotoBytes}`,
    }),
    { abortSignal: AbortSignal.timeout(8000) },
  );
  const total = Number(source.ContentRange?.split("/")[1] ?? source.ContentLength);
  if (!source.Body || !Number.isSafeInteger(total) || total < 1 || total > maxPhotoBytes) {
    if (source.Body && "destroy" in source.Body) source.Body.destroy();
    return null;
  }
  return source.Body.transformToByteArray();
}

export async function discardLocalProjectUploads(
  ownerId: string,
  entityId: string,
  uploads: string[],
) {
  if (!localMediaDirectory()) return;
  await Promise.allSettled(
    uploads.map((id) => deletePrivateImage(pendingProjectPhotoKey(ownerId, entityId, id))),
  );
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
