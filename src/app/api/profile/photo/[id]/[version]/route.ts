import { cookies } from "next/headers";
import { z } from "zod";
import { profilePhotoKey } from "@/features/profile/photo";
import { ownerCookie, readOwnerSession } from "@/server/auth/paid-onboarding";
import { canReadProfilePhoto } from "@/server/db/queries/profiles";
import { readPrivateImage } from "@/server/media/private-storage";
import { isPaymentToken } from "@/server/payments/session-token";

const paramsSchema = z.object({ id: z.uuid(), version: z.uuid() });
const headers = { "Cache-Control": "private, no-store" };

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/profile/photo/[id]/[version]">,
) {
  const input = paramsSchema.safeParse(await params);
  if (!input.success) return new Response(null, { status: 404, headers });
  const { id, version } = input.data;
  const key = profilePhotoKey(id, version);

  try {
    if (!(await canReadProfilePhoto(id, key))) {
      const token = (await cookies()).get(ownerCookie)?.value;
      const owner = isPaymentToken(token) ? await readOwnerSession(token) : null;
      if (!owner || !(await canReadProfilePhoto(id, key, owner.id)))
        return new Response(null, { status: 404, headers });
    }

    const body = await readPrivateImage(key);
    if (!body) return new Response(null, { status: 404, headers });
    return new Response(body, { headers: { ...headers, "Content-Type": "image/webp" } });
  } catch {
    return new Response(null, { status: 502, headers });
  }
}
