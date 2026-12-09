import { createRoom } from "@/server/lanSync";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { payload?: unknown; device?: unknown };
    const result = createRoom(body.payload, body.device);
    return Response.json(result);
  } catch {
    return Response.json({ error: "无法创建同步房间" }, { status: 400 });
  }
}
