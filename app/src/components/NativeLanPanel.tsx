"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { useStore } from "@/lib/store";
import { useI18n } from "@/lib/useI18n";
import { makeSyncPayload, normalizePayload, payloadHash } from "@/lib/sync";
import { formatNumber } from "@/lib/utils";

type LanStatus = "idle" | "connecting" | "connected";

interface DiscoveredRoom {
  name: string;
  ip: string;
  code: string;
  port?: number;
}

interface NativeLanEvent {
  type: string;
  code?: string;
  ip?: string;
  host?: string;
  peers?: string[];
  rooms?: DiscoveredRoom[];
  payload?: unknown;
  message?: string;
}

interface NativeLanBridge {
  getLocalIp?: () => string;
  startHost?: (name: string, payload: string) => void;
  joinRoom?: (host: string, code: string, name: string, payload: string) => void;
  push?: (payload: string) => void;
  leave?: () => void;
  startDiscovery?: () => void;
  stopDiscovery?: () => void;
}

declare global {
  interface Window {
    MoenoteLan?: NativeLanBridge;
    MoenoteLanNative?: { onEvent?: (raw: string) => void };
  }
}

function copyText(text: string, message: string, toast: (message: string, tone?: "success" | "danger") => void) {
  const write = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      document.body.removeChild(area);
    }
    toast(message, "success");
  };
  void write();
}

export function NativeLanPanel() {
  const { state, mergeRemotePayload, toast } = useStore();
  const { t, tag } = useI18n();
  const [available, setAvailable] = useState(false);
  const [status, setStatus] = useState<LanStatus>("idle");
  const [hosting, setHosting] = useState(false);
  const [code, setCode] = useState("");
  const [ip, setIp] = useState("");
  const [host, setHost] = useState("");
  const [peers, setPeers] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [autoSync, setAutoSync] = useState(true);
  const [lastSync, setLastSync] = useState("");
  const [hostInput, setHostInput] = useState("");
  const [codeInput, setCodeInput] = useState("");
  const [rooms, setRooms] = useState<DiscoveredRoom[]>([]);

  const stateRef = useRef(state);
  const lastPushed = useRef("");
  const lastRemote = useRef("");
  const handleEventRef = useRef<(raw: string) => void>(() => {});

  const deviceName = state.sync.lan.deviceName || t("萌记 Android");
  const connected = status === "connected";
  const deviceCount = connected ? peers.length + 1 : 0;
  const localHash = useMemo(
    () => payloadHash(makeSyncPayload(state)),
    [state.notes, state.collections, state.sync.tombstones]
  );

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const receivePayload = (payload: unknown) => {
    const normalized = normalizePayload(payload);
    lastRemote.current = payloadHash(normalized);
    mergeRemotePayload(normalized);
    setLastSync(new Date().toISOString());
    toast("已接收另一台手机的笔记", "success");
  };

  const resetConnection = () => {
    setStatus("idle");
    setHosting(false);
    setCode("");
    setPeers([]);
    setHost("");
    setError("");
  };

  const handleEvent = (raw: string) => {
    let event: NativeLanEvent;
    try {
      event = JSON.parse(raw) as NativeLanEvent;
    } catch {
      return;
    }
    if (event.type === "hosting") {
      window.MoenoteLan?.stopDiscovery?.();
      setRooms([]);
      setStatus("connected");
      setHosting(true);
      setCode(event.code || "");
      setIp(event.ip || "");
      setHost("");
      setPeers(Array.isArray(event.peers) ? event.peers : []);
      setError("");
      toast("房间已创建，等待另一台手机加入", "success");
      return;
    }
    if (event.type === "joined") {
      window.MoenoteLan?.stopDiscovery?.();
      setRooms([]);
      setStatus("connected");
      setHosting(false);
      setCode(event.code || codeInput);
      setHost(event.host || hostInput);
      setPeers(Array.isArray(event.peers) ? event.peers : []);
      setError("");
      if (event.payload) receivePayload(event.payload);
      toast("已加入手机直连房间", "success");
      return;
    }
    if (event.type === "discovered") {
      setRooms(Array.isArray(event.rooms) ? event.rooms : []);
      return;
    }
    if (event.type === "peers") {
      setPeers(Array.isArray(event.peers) ? event.peers : []);
      return;
    }
    if (event.type === "payload") {
      if (event.payload) receivePayload(event.payload);
      return;
    }
    if (event.type === "error") {
      setStatus("idle");
      setHosting(false);
      setPeers([]);
      setError(event.message || "连接失败");
      toast(event.message || "连接失败", "danger");
      return;
    }
    if (event.type === "left") {
      resetConnection();
      window.MoenoteLan?.startDiscovery?.();
    }
  };

  handleEventRef.current = handleEvent;

  useEffect(() => {
    const bridge = window.MoenoteLan;
    setAvailable(Boolean(bridge));
    if (bridge?.getLocalIp) {
      try {
        setIp(bridge.getLocalIp() || "");
      } catch {
        /* ignore */
      }
    }
    const handler = (raw: string) => handleEventRef.current(raw);
    window.MoenoteLanNative = { onEvent: handler };
    bridge?.startDiscovery?.();
    return () => {
      if (window.MoenoteLanNative?.onEvent === handler) {
        delete window.MoenoteLanNative;
      }
      window.MoenoteLan?.stopDiscovery?.();
      window.MoenoteLan?.leave?.();
    };
  }, []);

  useEffect(() => {
    if (!connected || !autoSync) return;
    if (!localHash || localHash === lastPushed.current || localHash === lastRemote.current) return;
    const timer = window.setTimeout(() => {
      const payload = makeSyncPayload(stateRef.current);
      if (payloadHash(payload) === lastPushed.current) return;
      lastPushed.current = payloadHash(payload);
      window.MoenoteLan?.push?.(JSON.stringify(payload));
      setLastSync(new Date().toISOString());
    }, 800);
    return () => window.clearTimeout(timer);
  }, [connected, autoSync, localHash]);

  const startHost = () => {
    const bridge = window.MoenoteLan;
    if (!bridge?.startHost) {
      setError("当前环境不支持原生局域网，请在 Android App 中使用");
      return;
    }
    setError("");
    setStatus("connecting");
    setHosting(false);
    setPeers([]);
    window.MoenoteLan?.stopDiscovery?.();
    setRooms([]);
    const payload = makeSyncPayload(state);
    lastPushed.current = payloadHash(payload);
    bridge.startHost(deviceName, JSON.stringify(payload));
  };

  const doJoin = (targetValue: string, codeValue: string) => {
    const bridge = window.MoenoteLan;
    if (!bridge?.joinRoom) {
      setError("当前环境不支持原生局域网，请在 Android App 中使用");
      return;
    }
    const target = targetValue.trim();
    const targetCode = codeValue.replace(/\D/g, "").slice(0, 6);
    if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(target)) {
      setError("请输入正确的对方手机 IP");
      return;
    }
    if (targetCode.length !== 6) {
      setError("请输入 6 位配对码");
      return;
    }
    setError("");
    setStatus("connecting");
    setHosting(false);
    setHost(target);
    setCode(targetCode);
    setPeers([]);
    window.MoenoteLan?.stopDiscovery?.();
    setRooms([]);
    const payload = makeSyncPayload(state);
    lastPushed.current = payloadHash(payload);
    bridge.joinRoom(target, targetCode, deviceName, JSON.stringify(payload));
  };

  const joinRoom = () => doJoin(hostInput, codeInput);

  const joinDiscovered = (room: DiscoveredRoom) => {
    setHostInput(room.ip);
    setCodeInput(room.code);
    doJoin(room.ip, room.code);
  };

  const syncNow = () => {
    if (!connected) return;
    const payload = makeSyncPayload(state);
    lastPushed.current = payloadHash(payload);
    window.MoenoteLan?.push?.(JSON.stringify(payload));
    setLastSync(new Date().toISOString());
    toast("同步包已发送", "success");
  };

  const leaveRoom = () => {
    window.MoenoteLan?.leave?.();
    resetConnection();
    window.MoenoteLan?.startDiscovery?.();
    toast("已断开手机直连", "success");
  };

  const displayDevices = connected
    ? [{ name: deviceName, self: true }, ...peers.map((name, index) => ({ name, self: false, key: index }))]
    : [];
  const nearbyRooms = rooms.filter((room) => !ip || room.ip !== ip);

  if (!available) {
    return (
      <section className="sync-panel">
        <div className="sync-panel__head">
          <div>
            <h2 className="sync-panel__title">{t("手机直连")}</h2>
            <p className="sync-panel__sub">{t("当前环境没有原生局域网能力，请在 Android App 中使用。")}</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className="sync-hero">
        <div className={`sync-orbit${status === "connecting" ? " is-syncing" : ""}`} aria-hidden="true">
          <span className="sync-orbit__core"><Icon name={connected ? "sync" : "wifi"} /></span>
          <i className="sync-orbit__dot sync-orbit__dot--a" />
          <i className="sync-orbit__dot sync-orbit__dot--b" />
          <i className="sync-orbit__dot sync-orbit__dot--c" />
        </div>
        <div className="sync-hero__content">
          <p className="sync-hero__eyebrow">PHONE TO PHONE</p>
          <h2 className="sync-hero__title">
            {connected
              ? t("已连接 {n} 台设备", { n: deviceCount })
              : status === "connecting"
                ? t("正在建立连接…")
                : t("手机直连")}
          </h2>
          <p className="sync-hero__last">
            {connected
              ? t(hosting ? "本机是房间主机 · 不经过电脑或服务器" : "已加入 {host} · 不经过电脑或服务器", { host })
              : t("一台手机创建房间，另一台输入它的 IP 和配对码；不需要电脑服务。")}
          </p>
          {error ? <p className="lan-error">{error}</p> : null}
          <div className="sync-hero__actions">
            {connected ? (
              <>
                <button className="btn btn-primary" type="button" onClick={syncNow}>
                  <Icon name="sync" /><span>{t("立即同步")}</span>
                </button>
                <button className="btn btn-ghost" type="button" onClick={leaveRoom}>
                  <Icon name="x" /><span>{t("断开房间")}</span>
                </button>
              </>
            ) : (
              <button className="btn btn-primary" type="button" onClick={startHost} disabled={status === "connecting"}>
                <Icon name="plus" /><span>{status === "connecting" ? t("创建中…") : t("创建房间")}</span>
              </button>
            )}
            <span className={`sync-hero__status${connected ? "" : " is-off"}`}>
              <i /><span>{t(connected ? "手机直连中" : status === "connecting" ? "连接中" : "等待连接")}</span>
            </span>
          </div>
          {connected ? (
            <div className="sync-hero__auto">
              <span className="sync-hero__auto-text">
                <strong>{t("自动同步")}</strong>
                <span>{t(autoSync ? "笔记变化后自动推送" : "只在本机保留，手动同步")}</span>
              </span>
              <label className="switch">
                <input type="checkbox" checked={autoSync} onChange={(event) => setAutoSync(event.target.checked)} />
                <span className="switch__track" />
              </label>
            </div>
          ) : null}
        </div>
      </section>

      <div className="sync-stats">
        <div className="sync-stat">
          <span className="sync-stat__icon"><Icon name="notes" /></span>
          <span className="sync-stat__text"><strong>{formatNumber(state.notes.length)}</strong><span>{t("本机笔记")}</span></span>
        </div>
        <div className="sync-stat">
          <span className="sync-stat__icon"><Icon name="devices" /></span>
          <span className="sync-stat__text"><strong>{formatNumber(deviceCount)}</strong><span>{t("在线设备")}</span></span>
        </div>
      </div>

      {!connected && nearbyRooms.length ? (
        <section className="sync-panel">
          <div className="sync-panel__head">
            <div>
              <h2 className="sync-panel__title">{t("附近的萌记")}</h2>
              <p className="sync-panel__sub">{t("同一 Wi-Fi 下自动发现，点一下就能加入。")}</p>
            </div>
            <span className="section-note">{nearbyRooms.length}</span>
          </div>
          <div className="device-list">
            {nearbyRooms.map((room) => (
              <button
                className="device-row discovered-room"
                type="button"
                key={`${room.ip}-${room.code}`}
                onClick={() => joinDiscovered(room)}
              >
                <span className="device-row__icon" style={{ "--device-color": "#2e8b7e" } as React.CSSProperties}>
                  <Icon name="wifi" />
                </span>
                <span className="device-row__info">
                  <span className="device-row__name">{room.name}</span>
                  <span className="device-row__meta">{room.ip} · {t("配对码")} {room.code}</span>
                </span>
                <span className="device-row__badge device-row__badge--paired">{t("加入")}</span>
              </button>
            ))}
          </div>
          <p className="lan-hint">找不到？确认两台手机在同一 Wi-Fi，且没有开启访客网络隔离。</p>
        </section>
      ) : null}

      {connected ? (
        <>
          <section className="sync-panel">
            <div className="sync-panel__head">
              <div>
                <h2 className="sync-panel__title">{t("房间与地址")}</h2>
                <p className="sync-panel__sub">
                  {t(hosting ? "把下面的 IP 和配对码告诉另一台手机。" : "已加入对方的手机房间。")}
                </p>
              </div>
              <span className="sync-hero__status"><i /><span>已连接</span></span>
            </div>
            <div className="lan-code-card">
              <p className="lan-code-label">PAIR CODE</p>
              <p className="lan-code">{code}</p>
              <div className="lan-actions">
                <button className="btn btn-soft" type="button" onClick={() => copyText(code, "配对码已复制", toast)}>
                  <Icon name="copy" /><span>{t("复制配对码")}</span>
                </button>
                {hosting ? (
                  <button className="btn btn-ghost" type="button" onClick={() => copyText(ip, "IP 已复制", toast)}>
                    <Icon name="copy" /><span>{t("复制 IP")}</span>
                  </button>
                ) : null}
              </div>
            </div>
            <p className="lan-invite">
              {hosting ? `HOST ${ip || "未获取到 Wi-Fi IP"} · PORT 47821` : `HOST ${host} · PORT 47821`}
            </p>
            <p className="lan-hint">
              两台手机需要连接同一个 Wi-Fi。{hosting ? "另一台手机输入这个 IP 和配对码加入。" : "如果连接断开，重新加入即可。"}
            </p>
            {lastSync ? <p className="lan-hint">上次同步：{new Date(lastSync).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}</p> : null}
          </section>

          <section className="sync-panel">
            <div className="sync-panel__head">
              <h2 className="sync-panel__title">已连接设备</h2>
              <span className="section-note">{displayDevices.length}</span>
            </div>
            <div className="device-list">
              {displayDevices.map((device, index) => (
                <div className="device-row" key={`${device.name}-${index}`}>
                  <span className="device-row__icon" style={{ "--device-color": "#2e8b7e" } as React.CSSProperties}>
                    <Icon name="smartphone" />
                  </span>
                  <span className="device-row__info">
                    <span className="device-row__name">{device.name}</span>
                    <span className="device-row__meta">同一 Wi-Fi · 手机直连</span>
                  </span>
                  <span className={`device-row__badge${device.self ? "" : " device-row__badge--paired"}`}>
                    {device.self ? "本机" : "已连接"}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </>
      ) : (
        <section className="sync-panel">
          <div className="sync-panel__head">
            <div>
              <h2 className="sync-panel__title">{t("加入另一台手机")}</h2>
              <p className="sync-panel__sub">{t("在创建房间的手机上查看 IP 和配对码，然后在这里输入。")}</p>
            </div>
          </div>
          <div className="native-lan-form">
            <label htmlFor="native-lan-host">{t("对方手机 IP")}</label>
            <input
              className="input"
              id="native-lan-host"
              type="text"
              inputMode="decimal"
              placeholder="192.168.1.20"
              maxLength={15}
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              value={hostInput}
              onChange={(event) =>
                setHostInput(
                  event.target.value
                    .replace(/[。．]/g, ".")
                    .replace(/[^0-9.]/g, "")
                    .slice(0, 15)
                )
              }
            />
            <label htmlFor="native-lan-code">{t("6 位配对码")}</label>
            <div className="lan-code-row">
              <input
                className="input lan-code-input"
                id="native-lan-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="000000"
                value={codeInput}
                onChange={(event) => setCodeInput(event.target.value.replace(/\D/g, "").slice(0, 6))}
              />
              <button className="btn btn-soft" type="button" onClick={joinRoom} disabled={status === "connecting"}>
                <Icon name="link" /><span>{status === "connecting" ? t("加入中…") : t("加入")}</span>
              </button>
            </div>
            {error ? <p className="lan-error">{error}</p> : null}
            <p className="lan-hint">
              {ip ? `${t("本机 IP：")}${ip} · ` : ""}{t("两台手机需在同一 Wi-Fi，端口 47821；不需要电脑或服务器。")}
            </p>
          </div>
        </section>
      )}
    </>
  );
}
