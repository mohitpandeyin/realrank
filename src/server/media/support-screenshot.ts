import "server-only";

import { randomUUID } from "node:crypto";
import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import sharp from "sharp";

import { privateMediaStorage } from "./private-storage";

export async function sanitizeScreenshot(file: File) {
  const input = sharp(await file.arrayBuffer(), {
    limitInputPixels: 20_000_000,
    failOn: "warning",
  });
  const { format } = await input.metadata();
  if (format !== "jpeg" && format !== "png" && format !== "webp") {
    throw new Error("Unsupported screenshot format");
  }
  return input
    .rotate()
    .resize({
      width: 1800,
      height: 1800,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 85 })
    .toBuffer();
}

export async function storeScreenshot(ticketId: string, image: Buffer) {
  const target = privateMediaStorage();
  if (!target) throw new Error("Support upload storage unavailable");
  const key = `support/${ticketId}/${randomUUID()}.webp`;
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

export async function readScreenshot(key: string) {
  const target = privateMediaStorage();
  if (!target || !key.startsWith("support/")) return null;

  const object = await target.client.send(
    new GetObjectCommand({ Bucket: target.bucket, Key: key }),
    { abortSignal: AbortSignal.timeout(8000) },
  );
  return object.Body?.transformToWebStream() ?? null;
}
