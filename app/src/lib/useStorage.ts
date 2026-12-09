"use client";

import { useCallback, useEffect, useState } from "react";

declare global {
  interface Window {
    MoenoteStorage?: { get?: () => void };
    MoenoteStorageNative?: { onEvent?: (raw: string) => void };
  }
}

export interface StorageUsage {
  total: number;
  free: number;
  app: number;
  apk: number;
  source: "native" | "browser";
}

interface NativeStorageEvent {
  type?: string;
  total?: number;
  free?: number;
  app?: number;
  apk?: number;
}

export function useStorageUsage() {
  const [usage, setUsage] = useState<StorageUsage | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const refresh = useCallback(() => setRefreshToken((value) => value + 1), []);

  useEffect(() => {
    let alive = true;
    const handler = (raw: string) => {
      try {
        const event = JSON.parse(raw) as NativeStorageEvent;
        if (event.type !== "storage") return;
        setUsage({
          total: Number(event.total) || 0,
          free: Number(event.free) || 0,
          app: Number(event.app) || 0,
          apk: Number(event.apk) || 0,
          source: "native",
        });
      } catch {
        /* ignore malformed native event */
      }
    };
    window.MoenoteStorageNative = { onEvent: handler };
    if (window.MoenoteStorage?.get) {
      window.MoenoteStorage.get();
    } else if (navigator.storage?.estimate) {
      navigator.storage.estimate().then((estimate) => {
        if (!alive) return;
        const total = Number(estimate.quota) || 0;
        const app = Number(estimate.usage) || 0;
        setUsage({ total, free: Math.max(0, total - app), app, apk: 0, source: "browser" });
      }).catch(() => {
        if (alive) setUsage(null);
      });
    }
    return () => {
      alive = false;
      if (window.MoenoteStorageNative?.onEvent === handler) delete window.MoenoteStorageNative;
    };
  }, [refreshToken]);

  return { usage, refresh };
}
