import { cookies } from "next/headers";
import { ownerCookie, readOwnerSession } from "@/server/auth/paid-onboarding";
import { readLocalProjectUpload } from "@/server/media/local-project-upload";
import { pendingProjectPhotoKey } from "@/server/media/portfolio-photos";
import { writePrivateImage } from "@/server/media/private-storage";
import { isPaymentToken } from "@/server/payments/session-token";

export async function PUT(request: Request) {
  const grant = readLocalProjectUpload(new URL(request.url));
  if (!grant) return new Response(null, { status: 404 });

  const token = (await cookies()).get(ownerCookie)?.value;
  const owner = isPaymentToken(token) ? await readOwnerSession(token) : null;
  if (owner?.id !== grant.ownerId) return new Response(null, { status: 403 });
  if (request.headers.get("content-type") !== grant.type || !request.body)
    return new Response(null, { status: 400 });

  const reader = request.body.getReader();
  const bytes = new Uint8Array(grant.size);
  let offset = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.length > bytes.length) {
        await reader.cancel();
        return new Response(null, { status: 413 });
      }
      bytes.set(value, offset);
      offset += value.length;
    }
    if (offset !== bytes.length) return new Response(null, { status: 400 });
    await writePrivateImage(
      pendingProjectPhotoKey(grant.ownerId, grant.entityId, grant.uploadId),
      bytes,
      grant.type,
    );
    return new Response(null, { status: 204 });
  } catch (error) {
    return new Response(null, {
      status: (error as NodeJS.ErrnoException).code === "EEXIST" ? 409 : 500,
    });
  } finally {
    reader.releaseLock();
  }
}
