import { can } from "@/features/auth/policy";
import { readStaffSession, uuid } from "@/server/auth/staff";
import { photoForReview } from "@/server/db/queries/staff-portfolio";
import { readPrivateImage } from "@/server/media/private-storage";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/admin/review/photo/[id]">,
) {
  const { id } = await params;
  const staff = await readStaffSession();
  if (!staff || !can(staff.role, "moderation:manage") || !uuid.safeParse(id).success) {
    return new Response(null, { status: 404 });
  }
  const key = await photoForReview(staff.id, id);
  if (!key) return new Response(null, { status: 404 });

  try {
    const body = await readPrivateImage(key);
    if (!body) return new Response(null, { status: 404 });
    return new Response(body, {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
