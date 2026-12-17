import "server-only";

import { randomUUID } from "node:crypto";
import sharp from "sharp";

import { readPrivateImage, writePrivateImage } from "./private-storage";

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
  const key = `support/${ticketId}/${randomUUID()}.webp`;
  await writePrivateImage(key, image);
  return key;
}

export function readScreenshot(key: string) {
  return key.startsWith("support/") ? readPrivateImage(key) : null;
}
