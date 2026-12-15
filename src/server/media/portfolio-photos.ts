import "server-only";

import { randomUUID } from "node:crypto";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { sql } from "drizzle-orm";
import sharp from "sharp";
import { maxPhotoBytes, maxPhotos } from "@/features/portfolio/photo-limits";
import { getDatabase } from "@/server/db/client";

import { privateMediaStorage } from "./private-storage";

function acceptsPhotos(ownerId: string, itemId: string) {
  return sql`
    p.id = ${itemId}::uuid AND e.owner_account_id = ${ownerId}::uuid
    AND p.publication_status = 'DRAFT' AND p.moderation_status = 'PENDING'
    AND p.submitted_for_review_at IS NULL
    AND (p.revision_of_id IS NULL OR EXISTS (SELECT 1 FROM portfolio_items original
      WHERE original.id = p.revision_of_id AND original.publication_status = 'PUBLISHED'
        AND original.moderation_status = 'APPROVED'))
  `;
}

export async function startPhotoUpload(
  ownerId: string,
  itemId: string,
  size: number,
  type: string,
) {
  const target = privateMediaStorage();
  if (!target) return { error: "Photo storage is unavailable." } as const;
  const result = await getDatabase().execute(sql`
    SELECT 1 FROM portfolio_items p JOIN entities e ON e.id = p.entity_id
    WHERE ${acceptsPhotos(ownerId, itemId)}
      AND (SELECT count(*) FROM portfolio_item_media WHERE portfolio_item_id IN (p.id, p.revision_of_id)) < ${maxPhotos}
  `);
  if (!result.rows.length) return { error: "This draft cannot accept more photos." } as const;
  const uploadId = randomUUID();
  const url = await getSignedUrl(
    target.client,
    new PutObjectCommand({
      Bucket: target.bucket,
      Key: `pending/${itemId}/${uploadId}`,
      ContentLength: size,
      ContentType: type,
    }),
    { expiresIn: 120, signableHeaders: new Set(["content-type", "content-length"]) },
  );
  return { uploadId, url } as const;
}

export async function finishPhotoUpload(ownerId: string, itemId: string, uploadId: string) {
  const target = privateMediaStorage();
  if (!target) return "Photo storage is unavailable.";
  const Bucket = target.bucket;
  const pendingKey = `pending/${itemId}/${uploadId}`;
  const displayKey = `portfolio/${itemId}/${uploadId}.webp`;
  const result = await getDatabase().transaction(async (tx) => {
    const owned = await tx.execute(sql`
      SELECT 1 FROM portfolio_items p JOIN entities e ON e.id = p.entity_id
      WHERE ${acceptsPhotos(ownerId, itemId)} FOR UPDATE OF p
    `);
    if (!owned.rows.length) return "This draft cannot accept photos.";
    const media = (
      await tx.execute<{
        storage_object_key: string;
        display_order: number;
        media_role: string;
      }>(sql`
      SELECT storage_object_key, display_order, media_role FROM portfolio_item_media WHERE portfolio_item_id = ${itemId}::uuid
    `)
    ).rows;
    if (media.some(({ storage_object_key }) => storage_object_key === displayKey)) return null;
    const totalSlots = (
      await tx.execute<{ count: number }>(sql`
      SELECT count(*)::int AS count FROM portfolio_item_media m WHERE m.portfolio_item_id IN
        (SELECT p.revision_of_id FROM portfolio_items p WHERE p.id = ${itemId}::uuid)
    `)
    ).rows[0].count;
    if (media.length + totalSlots >= maxPhotos) return "A project can have up to 10 photos.";
    const used = new Set(media.map(({ display_order }) => display_order));
    const order = Array.from({ length: maxPhotos }, (_, i) => i + 1).find((n) => !used.has(n));
    if (!order) return "A project can have up to 10 photos.";

    const source = await target.client.send(
      new GetObjectCommand({
        Bucket,
        Key: pendingKey,
        Range: `bytes=0-${maxPhotoBytes}`,
      }),
    );
    const total = Number(source.ContentRange?.split("/")[1] ?? source.ContentLength);
    if (!source.Body || !Number.isSafeInteger(total) || !total || total > maxPhotoBytes) {
      if (source.Body && "destroy" in source.Body) source.Body.destroy();
      return "Use a photo up to 5 MB.";
    }
    const bytes = await source.Body.transformToByteArray();
    const image = sharp(bytes, { limitInputPixels: 40_000_000, failOn: "warning" });
    const { format } = await image.metadata();
    if (format !== "jpeg" && format !== "png" && format !== "webp")
      return "Use a JPEG, PNG or WebP image.";
    const { data, info } = await image
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
    await target.client.send(
      new PutObjectCommand({ Bucket, Key: displayKey, ContentType: "image/webp", Body: data }),
    );
    const role = media.some(({ media_role }) => media_role === "COVER") ? "GALLERY" : "COVER";
    await tx.execute(sql`
      INSERT INTO portfolio_item_media (portfolio_item_id, storage_object_key, display_order, media_role, width_px, height_px, mime_type)
      VALUES (${itemId}::uuid, ${displayKey}, ${order}, ${role}, ${info.width}, ${info.height}, 'image/webp')
    `);
    return null;
  });
  if (!result)
    await target.client.send(new DeleteObjectCommand({ Bucket, Key: pendingKey })).catch(() => {});
  return result;
}

export async function photoUrl(id: string, ownerId: string | null) {
  const target = privateMediaStorage();
  if (!target) return null;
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
  return media
    ? getSignedUrl(target.client, new GetObjectCommand({ Bucket: target.bucket, Key: media.key }), {
        expiresIn: 60,
      })
    : null;
}
