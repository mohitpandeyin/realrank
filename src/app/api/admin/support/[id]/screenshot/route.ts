import { readStaffSession, uuid } from "@/server/auth/staff";
import { supportTicket } from "@/server/db/queries/staff-support";
import { readScreenshot } from "@/server/media/support-screenshot";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/admin/support/[id]/screenshot">,
) {
  const staff = await readStaffSession();
  const { id } = await params;
  if (!staff || !uuid.safeParse(id).success) return new Response(null, { status: 404 });
  const ticket = await supportTicket(staff, id);
  if (!ticket?.object_key) return new Response(null, { status: 404 });
  try {
    const body = await readScreenshot(ticket.object_key);
    if (!body) return new Response(null, { status: 404 });
    return new Response(body, {
      headers: {
        "Content-Type": "image/webp",
        "Content-Disposition": 'attachment; filename="support-screenshot.webp"',
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
