import { leaveRoom } from "@/server/lanSync";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { code?: string; deviceId?: string };
    if (body.code) leaveRoom(body.code, body.deviceId || "");
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
}
