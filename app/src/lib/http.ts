"use client";

declare global {
  interface Window {
    MoenoteHttp?: { get?: (url: string, requestId: string) => void };
    MoenoteHttpNative?: { onResult?: (raw: string) => void };
  }
}

interface NativeHttpResult {
  id: string;
  status: number;
  body: string;
  error: string;
}

interface PendingRequest {
  resolve: (body: string) => void;
  reject: (error: Error) => void;
  timer: number;
}

const pending = new Map<string, PendingRequest>();
let requestSeq = 0;

function ensureReceiver() {
  if (window.MoenoteHttpNative?.onResult) return;
  window.MoenoteHttpNative = {
    onResult(raw: string) {
      try {
        const result = JSON.parse(raw) as NativeHttpResult;
        const item = pending.get(result.id);
        if (!item) return;
        pending.delete(result.id);
        window.clearTimeout(item.timer);
        if (result.error) {
          item.reject(new Error(result.error));
          return;
        }
        if (result.status < 200 || result.status >= 300) {
          item.reject(new Error(`天气服务返回 HTTP ${result.status}`));
          return;
        }
        item.resolve(result.body || "");
      } catch {
        /* ignore malformed native response */
      }
    },
  };
}

function nativeGet(url: string): Promise<string> | null {
  const bridge = window.MoenoteHttp;
  if (!bridge?.get) return null;
  ensureReceiver();
  return new Promise((resolve, reject) => {
    const id = `weather-${Date.now()}-${++requestSeq}`;
    const timer = window.setTimeout(() => {
      pending.delete(id);
      reject(new Error("天气请求超时"));
    }, 25_000);
    pending.set(id, { resolve, reject, timer });
    try {
      bridge.get?.(url, id);
    } catch (error) {
      pending.delete(id);
      window.clearTimeout(timer);
      reject(error instanceof Error ? error : new Error("天气请求失败"));
    }
  });
}

export async function httpGetText(url: string): Promise<string> {
  const native = nativeGet(url);
  if (native) return native;
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`天气服务返回 HTTP ${response.status}`);
  }
  return response.text();
}

export async function httpGetJson<T>(url: string): Promise<T> {
  const text = await httpGetText(url);
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error("天气服务返回了无法解析的数据");
  }
}
