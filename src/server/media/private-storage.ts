import "server-only";

import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

export function localMediaDirectory() {
  return process.env.NODE_ENV === "development" && process.env.APP_ENV === "development"
    ? process.env.REALRANK_LOCAL_MEDIA_DIR || null
    : null;
}

function localObjectPath(directory: string, key: string) {
  if (!key.split("/").every((component) => /^[a-z\d][a-z\d._-]*$/i.test(component))) {
    throw new Error("Invalid local media key.");
  }
  return join(directory, key);
}

export function privateMediaStorage() {
  const account = process.env.R2_ACCOUNT_ID;
  const bucket = process.env.R2_PORTFOLIO_BUCKET;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  if (!account || !/^[a-f0-9]{32}$/.test(account) || !bucket || !accessKeyId || !secretAccessKey)
    return null;
  const client = new S3Client({
    region: "auto",
    endpoint: `https://${account}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId, secretAccessKey },
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return { client, bucket };
}
export async function readPrivateImage(key: string) {
  const local = localMediaDirectory();
  if (local) {
    const file = await readFile(localObjectPath(local, key)).catch(
      (error: NodeJS.ErrnoException) => {
        if (error.code === "ENOENT") return null;
        throw error;
      },
    );
    return file ? new Response(file).body : null;
  }
  const target = privateMediaStorage();
  if (!target) return null;
  const object = await target.client.send(
    new GetObjectCommand({ Bucket: target.bucket, Key: key }),
    { abortSignal: AbortSignal.timeout(8000) },
  );
  return object.Body?.transformToWebStream() ?? null;
}

export async function writePrivateImage(key: string, body: Uint8Array, contentType = "image/webp") {
  const local = localMediaDirectory();
  if (local) {
    const file = localObjectPath(local, key);
    await mkdir(dirname(file), { recursive: true, mode: 0o700 });
    await writeFile(file, body, { mode: 0o600, flag: "wx" });
    return;
  }
  const target = privateMediaStorage();
  if (!target) throw new Error("Image storage is unavailable.");
  await target.client.send(
    new PutObjectCommand({ Bucket: target.bucket, Key: key, Body: body, ContentType: contentType }),
    {
      abortSignal: AbortSignal.timeout(8000),
    },
  );
}

export async function deletePrivateImage(key: string) {
  const local = localMediaDirectory();
  if (local) {
    await rm(localObjectPath(local, key), { force: true });
    return;
  }
  const target = privateMediaStorage();
  if (!target) return;
  await target.client.send(new DeleteObjectCommand({ Bucket: target.bucket, Key: key }), {
    abortSignal: AbortSignal.timeout(3000),
  });
}
