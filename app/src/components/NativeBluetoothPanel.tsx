"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { useStore } from "@/lib/store";
import { useI18n } from "@/lib/useI18n";
import { makeSyncPayload, normalizePayload, payloadHash } from "@/lib/sync";
import { formatNumber } from "@/lib/utils";

type BtStatus = "idle" | "connecting" | "hosting" | "connected";

interface BtDevice {
  name: string;
  address: string;
}

interface BtEvent {
  type: string;
  devices?: BtDevice[];
  peers?: string[];
  name?: string;
  payload?: unknown;
  message?: string;
  granted?: boolean;
}

interface BtBridge {
  requestPermissions?: () => void;
  listDevices?: () => void;
  startHost?: (name: string, payload: string) => void;
  connect?: (address: string, name: string, payload: string) => void;
  push?: (payload: string) => void;
  leave?: () => void;
  openSettings?: () => void;
}

declare global {
  interface Window {
    MoenoteBluetooth?: BtBridge;
    MoenoteBluetoothNative?: { onEvent?: (raw: string) => void };
  }
}

export function NativeBluetoothPanel() {
  const { state, mergeRemotePayload, toast } = useStore();
  const { t, tag } = useI18n();
  const [available, setAvailable] = useState(false);
  const [status, setStatus] = useState<BtStatus>("idle");
  const [hosting, setHosting] = useState(false);
  const [devices, setDevices] = useState<BtDevice[]>([]);
  const [peers, setPeers] = useState<string[]>([]);
  const [hostName, setHostName] = useState("");
  const [error, setError] = useState("");
  const [autoSync, setAutoSync] = useState(true);
  const [lastSync, setLastSync] = useState("");

  const stateRef = useRef(state);
  const lastPushed = useRef("");
  const lastRemote = useRef("");
  const handlerRef = useRef<(raw: string) => void>(() => {});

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
    toast("已接收蓝牙同步的笔记", "success");
  };

  const reset = () => {
    setStatus("idle");
    setHosting(false);
    setPeers([]);
    setHostName("");
    setError("");
  };

  const handleEvent = (raw: string) => {
    let event: BtEvent;
    try {
      event = JSON.parse(raw) as BtEvent;
    } catch {
      return;
    }
    if (event.type === "permission") {
      if (event.granted) {
        setError("");
        window.MoenoteBluetooth?.listDevices?.();
      } else {
        setError("需要蓝牙权限，请允许后重试");
      }
      return;
    }
    if (event.type === "devices") {
      setDevices(Array.isArray(event.devices) ? event.devices : []);
      setError("");
      return;
    }
    if (event.type === "hosting") {
      setStatus("hosting");
      setHosting(true);
      setPeers([]);
      setHostName(event.name || "");
      setError("");
      toast("蓝牙房间已开启，等待另一台手机连接", "success");
      return;
    }
    if (event.type === "connecting") {
      setStatus("connecting");
      setHostName(event.name || "");
      setError("");
      return;
    }
    if (event.type === "joined") {
      setStatus("connected");
      setHosting(false);
      setHostName(event.name || "");
      setPeers(Array.isArray(event.peers) ? event.peers : []);
      setError("");
      if (event.payload) receivePayload(event.payload);
      toast("蓝牙直连成功", "success");
      return;
    }
    if (event.type === "peers") {
      const next = Array.isArray(event.peers) ? event.peers : [];
      setPeers(next);
      if (next.length > 0) setStatus("connected");
      else if (hosting) setStatus("hosting");
      return;
    }
    if (event.type === "payload") {
      if (event.payload) receivePayload(event.payload);
      return;
    }
    if (event.type === "error") {
      setError(event.message || "蓝牙连接失败");
      toast(event.message || "蓝牙连接失败", "danger");
      setStatus("idle");
      setHosting(false);
      setPeers([]);
      return;
    }
    if (event.type === "left") {
      reset();
    }
  };

  handlerRef.current = handleEvent;

  useEffect(() => {
    const bridge = window.MoenoteBluetooth;
    setAvailable(Boolean(bridge));
    const handler = (raw: string) => handlerRef.current(raw);
    window.MoenoteBluetoothNative = { onEvent: handler };
    bridge?.requestPermissions?.();
    return () => {
      if (window.MoenoteBluetoothNative?.onEvent === handler) {
        delete window.MoenoteBluetoothNative;
      }
      window.MoenoteBluetooth?.leave?.();
    };
  }, []);

  useEffect(() => {
    if (!connected || !autoSync) return;
    if (!localHash || localHash === lastPushed.current || localHash === lastRemote.current) return;
    const timer = window.setTimeout(() => {
      const payload = makeSyncPayload(stateRef.current);
      if (payloadHash(payload) === lastPushed.current) return;
      lastPushed.current = payloadHash(payload);
      window.MoenoteBluetooth?.push?.(JSON.stringify(payload));
      setLastSync(new Date().toISOString());
    }, 800);
    return () => window.clearTimeout(timer);
  }, [connected, autoSync, localHash]);

  const startHost = () => {
    const bridge = window.MoenoteBluetooth;
    if (!bridge?.startHost) {
      setError("当前环境不支持原生蓝牙，请在 Android App 中使用");
      return;
    }
    setError("");
    setStatus("hosting");
    setHosting(true);
    setPeers([]);
    const payload = makeSyncPayload(state);
    lastPushed.current = payloadHash(payload);
    bridge.startHost(deviceName, JSON.stringify(payload));
  };

  const connectTo = (device: BtDevice) => {
    const bridge = window.MoenoteBluetooth;
    if (!bridge?.connect) return;
    setError("");
    setStatus("connecting");
    setHosting(false);
    setHostName(device.name);
    setPeers([]);
    const payload = makeSyncPayload(state);
    lastPushed.current = payloadHash(payload);
    bridge.connect(device.address, device.name, JSON.stringify(payload));
  };

  const syncNow = () => {
    if (!connected) return;
    const payload = makeSyncPayload(state);
    lastPushed.current = payloadHash(payload);
    window.MoenoteBluetooth?.push?.(JSON.stringify(payload));
    setLastSync(new Date().toISOString());
    toast("同步包已发送", "success");
  };

  const leave = () => {
    window.MoenoteBluetooth?.leave?.();
    reset();
    toast("已断开蓝牙直连", "success");
  };

  const displayDevices = connected
    ? [{ name: deviceName, self: true }, ...peers.map((name, index) => ({ name, self: false, key: index }))]
    : [];

  if (!available) {
    return (
      <section className="sync-panel">
        <div className="sync-panel__head">
          <div>
            <h2 className="sync-panel__title">蓝牙直连</h2>
            <p className="sync-panel__sub">当前环境没有原生蓝牙能力，请在 Android App 中使用。</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="sync-panel bt-panel">
      <div className="sync-panel__head">
        <div>
          <p className="lan-kicker">BLUETOOTH DIRECT</p>
          <h2 className="sync-panel__title">
            {connected ? t("蓝牙已连接 {n} 台设备", { n: deviceCount }) : status === "hosting" ? t("等待另一台手机连接") : t("蓝牙直连")}
          </h2>
          <p className="sync-panel__sub">
            {connected
              ? hosting
                ? t("本机作为蓝牙主机，不经过服务器。")
                : t("已连接 {host}，不经过服务器。", { host: hostName })
              : t("两台手机先在系统蓝牙里配对，再在 App 内选择对方；第一次使用会申请蓝牙权限。")}
          </p>
        </div>
        <span className="ble-icon"><Icon name="bluetooth" /></span>
      </div>

      {error ? <p className="lan-error">{error}</p> : null}

      {connected ? (
        <>
          <div className="sync-hero__actions bt-actions">
            <button className="btn btn-primary" type="button" onClick={syncNow}>
              <Icon name="sync" /><span>{t("立即同步")}</span>
            </button>
            <button className="btn btn-ghost" type="button" onClick={leave}>
              <Icon name="x" /><span>{t("断开连接")}</span>
            </button>
          </div>
          <div className="sync-hero__auto bt-auto">
            <span className="sync-hero__auto-text">
              <strong>{t("自动同步")}</strong>
              <span>{t(autoSync ? "笔记变化后自动推送" : "只在本机保留，手动同步")}</span>
            </span>
            <label className="switch">
              <input type="checkbox" checked={autoSync} onChange={(event) => setAutoSync(event.target.checked)} />
              <span className="switch__track" />
            </label>
          </div>
          <div className="sync-stats bt-stats">
            <div className="sync-stat">
              <span className="sync-stat__icon"><Icon name="notes" /></span>
              <span className="sync-stat__text"><strong>{formatNumber(state.notes.length)}</strong><span>{t("本机笔记")}</span></span>
            </div>
            <div className="sync-stat">
              <span className="sync-stat__icon"><Icon name="devices" /></span>
              <span className="sync-stat__text"><strong>{formatNumber(deviceCount)}</strong><span>{t("在线设备")}</span></span>
            </div>
          </div>
          <div className="device-list">
            {displayDevices.map((device, index) => (
              <div className="device-row" key={`${device.name}-${index}`}>
                <span className="device-row__icon" style={{ "--device-color": "#4f8bc4" } as React.CSSProperties}>
                  <Icon name="smartphone" />
                </span>
                <span className="device-row__info">
                  <span className="device-row__name">{device.name}</span>
                  <span className="device-row__meta">{t("蓝牙 RFCOMM · 手机直连")}</span>
                </span>
                <span className={`device-row__badge${device.self ? "" : " device-row__badge--paired"}`}>
                  {t(device.self ? "本机" : "已连接")}
                </span>
              </div>
            ))}
          </div>
          {lastSync ? <p className="lan-hint">{t("上次同步：")}{new Date(lastSync).toLocaleTimeString(tag, { hour: "2-digit", minute: "2-digit" })}</p> : null}
        </>
      ) : (
        <>
          {status === "hosting" ? (
            <div className="bt-host-state">
              <span className="sync-hero__status"><i /><span>{t("等待连接")}</span></span>
              <p className="lan-hint">另一台手机已经和本机配对后，在它的蓝牙页里选择「{hostName || deviceName}」。</p>
              <div className="lan-actions">
                <button className="btn btn-ghost" type="button" onClick={leave}>
                  <Icon name="x" /><span>{t("关闭蓝牙房间")}</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="bt-actions">
                <button className="btn btn-primary" type="button" onClick={startHost} disabled={status === "connecting"}>
                  <Icon name="plus" /><span>{t("作为主机等待")}</span>
                </button>
                <button className="btn btn-soft" type="button" onClick={() => window.MoenoteBluetooth?.openSettings?.()}>
                  <Icon name="bluetooth" /><span>{t("系统蓝牙设置")}</span>
                </button>
              </div>
              <div className="bt-pair-head">
                <span>{t("已配对手机")}</span>
                <button className="btn btn-ghost btn--sm" type="button" onClick={() => window.MoenoteBluetooth?.listDevices?.()}>
                  <Icon name="refresh" /><span>{t("刷新")}</span>
                </button>
              </div>
              {devices.length ? (
                <div className="device-list">
                  {devices.map((device) => (
                    <button
                      className="device-row discovered-room"
                      type="button"
                      key={device.address}
                      onClick={() => connectTo(device)}
                      disabled={status === "connecting"}
                    >
                      <span className="device-row__icon" style={{ "--device-color": "#4f8bc4" } as React.CSSProperties}>
                        <Icon name="smartphone" />
                      </span>
                      <span className="device-row__info">
                        <span className="device-row__name">{device.name}</span>
                        <span className="device-row__meta">{device.address}</span>
                      </span>
                      <span className="device-row__badge device-row__badge--paired">
                        {t(status === "connecting" && hostName === device.name ? "连接中" : "连接")}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="lan-hint">还没有已配对手机。先点「系统蓝牙设置」完成配对，再回来刷新。</p>
              )}
              <p className="lan-hint">两台手机必须先在系统蓝牙里配对；App 不会自动扫描或替你配对。</p>
            </>
          )}
        </>
      )}
    </section>
  );
}
