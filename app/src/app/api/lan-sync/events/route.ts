import { getRoom, subscribeRoom } from "@/server/lanSync";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const encoder = new TextEncoder();

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code") || "";
  const deviceId = url.searchParams.get("device") || "";
  const name = url.searchParams.get("name") || "萌记设备";
  const room = getRoom(code);
  if (!room) {
    return Response.json({ error: "房间不存在或已过期" }, { status: 404 });
  }

  let heartbeat: ReturnType<typeof setInterval> | null = null;
  let cleanup: (() => void) | null = null;
  let stopped = false;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (heartbeat) clearInterval(heartbeat);
    heartbeat = null;
    cleanup?.();
    cleanup = null;
  };

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      cleanup = subscribeRoom(room, { id: deviceId, name }, controller);
      heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": ping\n\n"));
        } catch {
          stop();
        }
      }, 20000);
      request.signal.addEventListener("abort", stop, { once: true });
    },
    cancel() {
      stop();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
