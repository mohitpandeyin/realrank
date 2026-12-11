import "server-only";

import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";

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
  const target = privateMediaStorage();
  if (!target) return null;
  const object = await target.client.send(
    new GetObjectCommand({ Bucket: target.bucket, Key: key }),
    { abortSignal: AbortSignal.timeout(8000) },
  );
  return object.Body?.transformToWebStream() ?? null;
}
