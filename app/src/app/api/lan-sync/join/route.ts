import { joinRoom } from "@/server/lanSync";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { code?: string; payload?: unknown; device?: unknown };
    if (!body.code || !/^\d{6}$/.test(body.code)) {
      return Response.json({ error: "配对码应为 6 位数字" }, { status: 400 });
    }
    const result = joinRoom(body.code, body.payload, body.device);
    if (!result) return Response.json({ error: "房间不存在或已过期" }, { status: 404 });
    return Response.json(result);
  } catch {
    return Response.json({ error: "无法加入同步房间" }, { status: 400 });
  }
}
