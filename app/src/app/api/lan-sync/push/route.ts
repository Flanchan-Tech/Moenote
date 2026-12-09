import { pushRoom } from "@/server/lanSync";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { code?: string; payload?: unknown; device?: unknown };
    if (!body.code) return Response.json({ error: "缺少房间码" }, { status: 400 });
    const result = pushRoom(body.code, body.payload, body.device);
    if (!result) return Response.json({ error: "房间不存在或已过期" }, { status: 404 });
    return Response.json(result);
  } catch {
    return Response.json({ error: "同步推送失败" }, { status: 400 });
  }
}
