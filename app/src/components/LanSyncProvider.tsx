"use client";

import { useCallback, useEffect, useMemo, useRef } from "react";
import { useStore } from "@/lib/store";
import { makeSyncPayload, payloadHash, type SyncPayload } from "@/lib/sync";

export function LanSyncProvider() {
  const standalone = process.env.NEXT_PUBLIC_STANDALONE === "true";
  const { state, updateSyncLan, mergeRemotePayload } = useStore();
  const lan = state.sync.lan;
  const stateRef = useRef(state);
  const lanRef = useRef(lan);
  const lastPushedHash = useRef("");
  const lastRemoteHash = useRef("");

  useEffect(() => {
    stateRef.current = state;
    lanRef.current = lan;
  }, [state, lan]);

  const localPayload = useMemo(
    () => makeSyncPayload({ notes: state.notes, collections: state.collections, sync: state.sync }),
    [state.notes, state.collections, state.sync.tombstones]
  );
  const localHash = useMemo(() => payloadHash(localPayload), [localPayload]);
  const localPayloadRef = useRef(localPayload);
  useEffect(() => {
    localPayloadRef.current = localPayload;
  }, [localPayload]);

  useEffect(() => {
    lastPushedHash.current = "";
    lastRemoteHash.current = "";
  }, [lan.roomCode]);

  const push = useCallback(
    async (force = false) => {
      const currentLan = lanRef.current;
      if (!currentLan.enabled || !currentLan.roomCode || !currentLan.deviceId) return;
      const payload = makeSyncPayload(stateRef.current);
      const hash = payloadHash(payload);
      if (!force && (hash === lastPushedHash.current || hash === lastRemoteHash.current)) return;
      try {
        const response = await fetch("/api/lan-sync/push", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code: currentLan.roomCode,
            device: { id: currentLan.deviceId, name: currentLan.deviceName || "萌记设备" },
            payload,
          }),
        });
        if (!response.ok) {
          const data = (await response.json().catch(() => ({}))) as { error?: string };
          updateSyncLan({ connected: false, error: data.error || "同步推送失败" });
          return;
        }
        const data = (await response.json()) as {
          payload?: SyncPayload;
          peers?: typeof currentLan.peers;
          version?: number;
        };
        lastPushedHash.current = hash;
        if (data.payload) {
          lastRemoteHash.current = payloadHash(data.payload);
          mergeRemotePayload(data.payload);
        }
        updateSyncLan({
          connected: true,
          peers: data.peers || currentLan.peers,
          lastSync: new Date().toISOString(),
          error: "",
        });
      } catch {
        updateSyncLan({ connected: false, error: "连接中断，正在尝试重连" });
      }
    },
    [mergeRemotePayload, updateSyncLan]
  );

  useEffect(() => {
    if (standalone || !lan.enabled || !lan.roomCode || !lan.deviceId) return;
    let source: EventSource | null = null;
    let stopped = false;
    let retryTimer: number | null = null;

    const connect = () => {
      if (stopped) return;
      source = new EventSource(
        `/api/lan-sync/events?code=${encodeURIComponent(lan.roomCode)}&device=${encodeURIComponent(
          lan.deviceId
        )}&name=${encodeURIComponent(lan.deviceName || "萌记设备")}`
      );
      source.onopen = () => {
        updateSyncLan({ connected: true, error: "" });
      };
      source.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as {
            type?: string;
            payload?: SyncPayload;
            peers?: typeof lan.peers;
          };
          if (data.payload) {
            lastRemoteHash.current = payloadHash(data.payload);
            mergeRemotePayload(data.payload);
          }
          updateSyncLan({
            connected: true,
            peers: data.peers || lanRef.current.peers,
            lastSync: new Date().toISOString(),
            error: "",
          });
        } catch {
          /* ignore malformed event */
        }
      };
      source.onerror = () => {
        updateSyncLan({ connected: false, error: "局域网连接断开，正在重连…" });
        source?.close();
        source = null;
        if (!stopped) {
          retryTimer = window.setTimeout(connect, 2500);
        }
      };
    };

    connect();
    return () => {
      stopped = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      source?.close();
    };
  }, [standalone, lan.enabled, lan.roomCode, lan.deviceId, lan.deviceName, mergeRemotePayload, updateSyncLan]);

  useEffect(() => {
    if (standalone || !lan.enabled || !lan.roomCode || !state.sync.enabled) return;
    if (!localHash || localHash === lastPushedHash.current || localHash === lastRemoteHash.current) return;
    const timer = window.setTimeout(() => void push(), 800);
    return () => window.clearTimeout(timer);
  }, [standalone, localHash, lan.enabled, lan.roomCode, state.sync.enabled, push]);

  useEffect(() => {
    if (standalone) return;
    const manual = () => void push(true);
    window.addEventListener("moenote:lan-sync", manual);
    return () => window.removeEventListener("moenote:lan-sync", manual);
  }, [standalone, push]);

  return null;
}
