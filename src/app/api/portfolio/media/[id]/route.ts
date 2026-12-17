import { cookies } from "next/headers";
import { z } from "zod";
import { ownerCookie, readOwnerSession } from "@/server/auth/paid-onboarding";
import { photoUrl, portfolioPhotoKey } from "@/server/media/portfolio-photos";
import { localMediaDirectory, readPrivateImage } from "@/server/media/private-storage";
import { isPaymentToken } from "@/server/payments/session-token";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return new Response(null, { status: 404 });
  const token = (await cookies()).get(ownerCookie)?.value;
  const owner = isPaymentToken(token) ? await readOwnerSession(token) : null;
  const editing = new URL(request.url).searchParams.has("edit");
  if (editing || localMediaDirectory()) {
    const headers = { "Cache-Control": "private, no-store" };
    if (editing && !owner) return new Response(null, { status: 404, headers });
    try {
      const key = await portfolioPhotoKey(id.data, owner?.id ?? null);
      const body = key && (await readPrivateImage(key));
      return body
        ? new Response(body, { headers: { ...headers, "Content-Type": "image/webp" } })
        : new Response(null, { status: 404, headers });
    } catch {
      return new Response(null, { status: 502, headers });
    }
  }
  const url = await photoUrl(id.data, owner?.id ?? null);
  return url
    ? new Response(null, {
        status: 302,
        headers: { Location: url, "Cache-Control": "private, no-store" },
      })
    : new Response(null, { status: 404, headers: { "Cache-Control": "private, no-store" } });
}
