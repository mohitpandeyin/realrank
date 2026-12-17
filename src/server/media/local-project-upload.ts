import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { maxPhotoBytes, photoTypes } from "@/features/portfolio/photo-limits";

import { localMediaDirectory } from "./private-storage";

const uploadSchema = z.object({
  ownerId: z.uuid(),
  entityId: z.uuid(),
  uploadId: z.uuid(),
  size: z.number().int().min(1).max(maxPhotoBytes),
  type: z.enum(photoTypes),
  expires: z.number(),
});

function signature(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest();
}

export function localProjectUploadUrl(input: Omit<z.infer<typeof uploadSchema>, "expires">) {
  const secret = process.env.REALRANK_LOCAL_MEDIA_SECRET;
  if (!localMediaDirectory() || !secret) return null;
  const payload = Buffer.from(JSON.stringify({ ...input, expires: Date.now() + 120_000 })).toString(
    "base64url",
  );
  const token = signature(payload, secret).toString("base64url");
  return `/api/portfolio/local-upload?payload=${payload}&token=${token}`;
}

export function readLocalProjectUpload(url: URL) {
  const secret = process.env.REALRANK_LOCAL_MEDIA_SECRET;
  const payload = url.searchParams.get("payload");
  const token = url.searchParams.get("token");
  if (
    !localMediaDirectory() ||
    !secret ||
    !payload ||
    payload.length > 600 ||
    !token ||
    !/^[\w-]{43}$/.test(token)
  )
    return null;
  const supplied = Buffer.from(token, "base64url");
  if (supplied.length !== 32 || !timingSafeEqual(supplied, signature(payload, secret))) return null;

  try {
    const input = uploadSchema.safeParse(JSON.parse(Buffer.from(payload, "base64url").toString()));
    return input.success && input.data.expires > Date.now() ? input.data : null;
  } catch {
    return null;
  }
}
