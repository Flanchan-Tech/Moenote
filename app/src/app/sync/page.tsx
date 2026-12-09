"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "@/components/Icon";
import { NativeLanPanel } from "@/components/NativeLanPanel";
import { NativeBluetoothPanel } from "@/components/NativeBluetoothPanel";
import { makeSyncPayload } from "@/lib/sync";
import { formatNumber, formatShortDate, formatTime } from "@/lib/utils";
import type { SyncPayload } from "@/lib/sync";

type Tab = "lan" | "ble";

function isMobileDevice() {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}

export default function SyncPage() {
  const standalone = process.env.NEXT_PUBLIC_STANDALONE === "true";
  const { state, hydrated, updateSyncLan, mergeRemotePayload, setSyncEnabled, toast } = useStore();
  const { t } = useI18n();
  const lan = state.sync.lan;
  const [tab, setTab] = useState<Tab>("lan");
  const [codeInput, setCodeInput] = useState("");
  const [busy, setBusy] = useState<"" | "create" | "join" | "leave">("");
  const [error, setError] = useState("");
  const [origin, setOrigin] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    document.title = `${standalone ? "同步" : "局域网同步"} · 萌记 Moenote`;
    setOrigin(window.location.origin);
    if (!standalone) {
      const params = new URLSearchParams(window.location.search);
      const room = params.get("room");
      if (room && /^\d{6}$/.test(room)) {
        setCodeInput(room);
        setTab("lan");
      }
    }
  }, [standalone]);

  const ensureDevice = useCallback(() => {
    const id = lan.deviceId || (typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `device-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);
    const name = lan.deviceName || `${state.settings.name} · ${isMobileDevice() ? "手机" : "Web"}`;
    if (!lan.deviceId || !lan.deviceName) {
      updateSyncLan({ deviceId: id, deviceName: name });
    }
    return { id, name };
  }, [lan.deviceId, lan.deviceName, state.settings.name, updateSyncLan]);

  useEffect(() => {
    if (!hydrated) return;
    if (!lan.deviceId || !lan.deviceName) ensureDevice();
  }, [hydrated, lan.deviceId, lan.deviceName, ensureDevice]);

  const createRoom = async () => {
    if (busy) return;
    const identity = ensureDevice();
    setBusy("create");
    setError("");
    try {
      const response = await fetch("/api/lan-sync/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ device: identity, payload: makeSyncPayload(state) }),
      });
      if (!response.ok) throw new Error("create failed");
      const data = (await response.json()) as { code: string; payload: SyncPayload; peers: typeof lan.peers };
      setCodeInput(data.code);
      mergeRemotePayload(data.payload);
      updateSyncLan({
        enabled: true,
        roomCode: data.code,
        deviceId: identity.id,
        deviceName: identity.name,
        connected: false,
        peers: data.peers || [],
        lastSync: new Date().toISOString(),
        error: "",
      });
      setSyncEnabled(true);
      toast("同步房间已创建", "success");
    } catch {
      setError("创建失败，请确认当前手机能访问这台局域网服务，然后重试。");
    } finally {
      setBusy("");
    }
  };

  const joinRoom = async () => {
    const code = codeInput.replace(/\D/g, "").slice(0, 6);
    if (code.length !== 6) {
      setError("请输入 6 位配对码");
      return;
    }
    if (busy) return;
    const identity = ensureDevice();
    setBusy("join");
    setError("");
    try {
      const response = await fetch("/api/lan-sync/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, device: identity, payload: makeSyncPayload(state) }),
      });
      const data = (await response.json()) as {
        error?: string;
        code?: string;
        payload?: SyncPayload;
        peers?: typeof lan.peers;
      };
      if (!response.ok || !data.code || !data.payload) {
        setError(data.error || "房间不存在或已过期");
        return;
      }
      updateSyncLan({
        enabled: true,
        roomCode: data.code,
        deviceId: identity.id,
        deviceName: identity.name,
        connected: false,
        peers: data.peers || [],
        lastSync: new Date().toISOString(),
        error: "",
      });
      mergeRemotePayload(data.payload);
      setSyncEnabled(true);
      toast("已加入同步房间", "success");
    } catch {
      setError("加入失败，请检查两台手机是否连接同一个局域网。");
    } finally {
      setBusy("");
    }
  };

  const leaveRoom = async () => {
    setBusy("leave");
    try {
      await fetch("/api/lan-sync/leave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: lan.roomCode, deviceId: lan.deviceId }),
      });
    } catch {
      /* leaving locally is enough */
    }
    updateSyncLan({ enabled: false, roomCode: "", connected: false, peers: [], error: "" });
    setSyncEnabled(false);
    setBusy("");
    setCodeInput("");
    toast("已断开同步房间", "success");
  };

  const syncNow = () => {
    window.dispatchEvent(new Event("moenote:lan-sync"));
    toast("正在同步…", "info");
  };

  const copyText = async (text: string, message: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        toast(message, "success");
        return;
      }
    } catch {
      /* HTTP LAN pages may not expose the async clipboard API */
    }
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand("copy");
      textarea.remove();
      if (copied) {
        toast(message, "success");
        return;
      }
    } catch {
      /* fall through to showing the value */
    }
    toast(text, "info");
  };

  const inviteLink = lan.roomCode ? `${origin}/sync?room=${lan.roomCode}` : "";

  const shareBundle = async () => {
    const payload = makeSyncPayload(state);
    const bundle = {
      app: "moenote",
      kind: "moenote-sync",
      version: 1,
      exportedAt: new Date().toISOString(),
      ...payload,
    };
    const json = JSON.stringify(bundle, null, 2);
    const fileName = `moenote-sync-${new Date().toISOString().slice(0, 10)}.json`;
    const nativeBridge = (window as unknown as {
      MoenoteNative?: { shareFile?: (name: string, data: string, mime: string) => void };
    }).MoenoteNative;
    if (nativeBridge?.shareFile) {
      const bytes = new TextEncoder().encode(json);
      let binary = "";
      bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
      nativeBridge.shareFile(fileName, btoa(binary), "application/json");
      toast("正在打开系统分享，请选择蓝牙 / 附近分享", "success");
      return;
    }
    const file = new File([json], fileName, {
      type: "application/json",
    });
    try {
      if (navigator.canShare?.({ files: [file] }) && navigator.share) {
        await navigator.share({ files: [file], title: "萌记同步包" });
        toast("同步包已交给系统分享", "success");
      } else {
        const url = URL.createObjectURL(file);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = file.name;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(url);
        toast("同步包已下载，可以分享到另一台手机", "success");
      }
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      toast("分享失败，可以再试一次", "danger");
    }
  };

  const importBundle = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<SyncPayload>;
      if (!Array.isArray(parsed.notes)) throw new Error("invalid bundle");
      mergeRemotePayload({
        notes: parsed.notes,
        collections: Array.isArray(parsed.collections) ? parsed.collections : [],
        tombstones: parsed.tombstones || {},
      });
      toast("同步包已导入", "success");
    } catch {
      toast("同步包格式不对，请选择萌记导出的文件", "danger");
    }
  };

  const peers = lan.peers.length ? lan.peers : [];
  const connected = lan.enabled && lan.connected;

  return (
    <main className="app-main">
      <div className="page-head">
        <p className="page-kicker">NEARBY SYNC</p>
        <h1 className="page-title">{t(standalone ? "同步" : "局域网同步")}</h1>
        <p className="page-sub">
          {standalone
            ? t("同一 Wi-Fi 下由手机直接交换笔记；也可以蓝牙 / 系统分享。")
            : t("同一 Wi-Fi 下直接交换笔记；也可以把同步包通过蓝牙分享给另一台手机。")}
        </p>
      </div>

      <div className="lan-tabs segmented" role="tablist" aria-label={t("同步方式")}>
        <button type="button" aria-pressed={tab === "lan"} onClick={() => setTab("lan")}>
          <Icon name="wifi" className="icon--sm" /> {t("同一 Wi-Fi")}
        </button>
        <button type="button" aria-pressed={tab === "ble"} onClick={() => setTab("ble")}>
          <Icon name="bluetooth" className="icon--sm" /> {t("蓝牙")}
        </button>
      </div>

      {tab === "lan" ? (
        standalone ? (
          <NativeLanPanel />
        ) : (
        <>
          <section className="sync-hero">
            <div className={`sync-orbit${busy ? " is-syncing" : ""}`} aria-hidden="true">
              <span className="sync-orbit__core"><Icon name="sync" /></span>
              <i className="sync-orbit__dot sync-orbit__dot--a" />
              <i className="sync-orbit__dot sync-orbit__dot--b" />
              <i className="sync-orbit__dot sync-orbit__dot--c" />
            </div>
            <div className="sync-hero__content">
              <p className="sync-hero__eyebrow">LOCAL SYNC</p>
              <h2 className="sync-hero__title">
                {connected ? `已连接 ${Math.max(1, peers.length)} 台设备` : lan.enabled ? "正在连接房间…" : "同一 Wi-Fi 同步"}
              </h2>
              <p className="sync-hero__last">
                {lan.enabled
                  ? lan.lastSync
                    ? `上次同步 · ${formatTime(lan.lastSync)}`
                    : "等待另一台设备加入…"
                  : "两台手机打开同一个局域网地址，就能互相交换笔记。"}
              </p>
              {error || lan.error ? <p className="lan-error">{error || lan.error}</p> : null}
              <div className="sync-hero__actions">
                {lan.enabled ? (
                  <>
                    <button className="btn btn-primary" type="button" onClick={syncNow}><Icon name="sync" /><span>立即同步</span></button>
                    <button className="btn btn-ghost" type="button" onClick={() => void leaveRoom()} disabled={busy === "leave"}>
                      <Icon name="x" /><span>断开房间</span>
                    </button>
                  </>
                ) : (
                  <button className="btn btn-primary" type="button" onClick={() => void createRoom()} disabled={busy === "create"}>
                    <Icon name="plus" /><span>{busy === "create" ? "创建中…" : "创建同步房间"}</span>
                  </button>
                )}
                <span className={`sync-hero__status${connected ? "" : " is-off"}`}><i /><span>{connected ? "局域网连接中" : "等待连接"}</span></span>
              </div>
              <div className="sync-hero__auto">
                <span className="sync-hero__auto-text">
                  <strong>自动同步</strong>
                  <span>{lan.enabled ? (state.sync.enabled ? "笔记变化后自动推送" : "只在本机保留，手动同步") : "连接房间后自动推送"}</span>
                </span>
                <label className="switch">
                  <input type="checkbox" checked={state.sync.enabled && lan.enabled} disabled={!lan.enabled} onChange={(event) => setSyncEnabled(event.target.checked)} />
                  <span className="switch__track" />
                </label>
              </div>
            </div>
          </section>

          <div className="sync-stats">
            <div className="sync-stat">
              <span className="sync-stat__icon"><Icon name="notes" /></span>
              <span className="sync-stat__text"><strong>{formatNumber(state.notes.length)}</strong><span>本机笔记</span></span>
            </div>
            <div className="sync-stat">
              <span className="sync-stat__icon"><Icon name="devices" /></span>
              <span className="sync-stat__text"><strong>{formatNumber(peers.length || (lan.enabled ? 1 : 0))}</strong><span>在线设备</span></span>
            </div>
          </div>

          {!lan.enabled ? (
            <section className="sync-panel">
              <div className="sync-panel__head">
                <div>
                  <h2 className="sync-panel__title">加入另一台手机</h2>
                  <p className="sync-panel__sub">输入对方房间的 6 位配对码。还没有房间？先点上面的「创建同步房间」。</p>
                </div>
              </div>
              <div className="lan-join-block">
                <label htmlFor="lan-code">6 位配对码</label>
                <div className="lan-code-row">
                  <input
                    className="input lan-code-input"
                    id="lan-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="000000"
                    value={codeInput}
                    onChange={(event) => setCodeInput(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  />
                  <button className="btn btn-soft" type="button" onClick={() => void joinRoom()} disabled={busy === "join"}>
                    <Icon name="link" /><span>{busy === "join" ? "加入中…" : "加入"}</span>
                  </button>
                </div>
              </div>
              {error ? <p className="lan-error">{error}</p> : null}
              <p className="lan-hint">
                当前地址：<code>{origin || "加载中…"}</code>
                {origin.includes("localhost") || origin.includes("127.0.0.1") ? " · 手机请改用电脑的局域网 IP 打开同一个地址。" : " · 两台手机需要打开这个地址。"}
              </p>
            </section>
          ) : (
            <>
              <section className="sync-panel">
                <div className="sync-panel__head">
                  <div>
                    <h2 className="sync-panel__title">房间与邀请</h2>
                    <p className="sync-panel__sub">把配对码告诉另一台手机，或复制邀请链接。</p>
                  </div>
                  <span className="sync-hero__status"><i /><span>{connected ? "已连接" : "连接中"}</span></span>
                </div>
                <div className="lan-code-card">
                  <p className="lan-code-label">PAIR CODE</p>
                  <p className="lan-code">{lan.roomCode}</p>
                  <div className="lan-actions">
                    <button className="btn btn-soft" type="button" onClick={() => void copyText(lan.roomCode, "配对码已复制")}><Icon name="copy" /><span>复制配对码</span></button>
                    <button className="btn btn-ghost" type="button" onClick={() => void copyText(inviteLink, "邀请链接已复制")}><Icon name="link" /><span>复制邀请链接</span></button>
                  </div>
                </div>
                <p className="lan-invite">{inviteLink}</p>
                <p className="lan-hint">两台手机需要在同一个局域网，并打开同一个萌记地址。当前地址：<code>{origin}</code></p>
              </section>

              <section className="sync-panel">
                <div className="sync-panel__head">
                  <h2 className="sync-panel__title">已连接设备</h2>
                  <span className="section-note">{peers.length || 1}</span>
                </div>
                <div className="device-list">
                  {peers.length ? peers.map((peer) => (
                    <div className="device-row" key={peer.id}>
                      <span className="device-row__icon" style={{ "--device-color": "#2e8b7e" } as React.CSSProperties}><Icon name="smartphone" /></span>
                      <span className="device-row__info">
                        <span className="device-row__name">{peer.name}</span>
                        <span className="device-row__meta">局域网 · {peer.id === lan.deviceId ? "本机" : `已连接 · ${peer.id.slice(-4).toUpperCase()}`}</span>
                      </span>
                      <span className={`device-row__badge${peer.id === lan.deviceId ? "" : " device-row__badge--paired"}`}>{peer.id === lan.deviceId ? "本机" : "已配对"}</span>
                    </div>
                  )) : (
                    <p className="lan-empty">正在等待另一台设备加入…</p>
                  )}
                </div>
              </section>
            </>
          )}

          <div className="encryption-card">
            <span className="encryption-card__icon"><Icon name="wifi" /></span>
            <div className="encryption-card__text">
              <strong>只在局域网内同步</strong>
              <p>笔记通过当前局域网里的萌记服务转发，不经过云端；关闭房间后连接即断开。</p>
            </div>
          </div>
        </>
        )
      ) : (
        <>
          {standalone ? <NativeBluetoothPanel /> : null}
          <section className="sync-panel lan-ble-panel">
            <div className="sync-panel__head">
              <div>
                <h2 className="sync-panel__title">系统分享同步包</h2>
                <p className="sync-panel__sub">把笔记打包，用系统蓝牙 / 隔空投送发给另一台手机，再导入。</p>
              </div>
              <span className="ble-icon"><Icon name="bluetooth" /></span>
            </div>
            <div className="lan-ble-actions">
              <button className="btn btn-primary" type="button" onClick={() => void shareBundle()}><Icon name="send" /><span>分享同步包</span></button>
              <button className="btn btn-soft" type="button" onClick={() => fileInputRef.current?.click()}><Icon name="upload" /><span>导入同步包</span></button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void importBundle(file);
                event.target.value = "";
              }}
            />
            <ol className="lan-steps">
              <li><span>1</span><p>在旧手机上点「分享同步包」，选择蓝牙 / 隔空投送。</p></li>
              <li><span>2</span><p>在新手机上接收文件，回到这里点「导入同步包」。</p></li>
              <li><span>3</span><p>导入后会用较新的笔记覆盖冲突内容，收藏夹一起同步。</p></li>
            </ol>
            <p className="lan-hint">
              {standalone
                ? "App 不会直接扫描蓝牙设备；这里调用系统分享面板，由系统通过蓝牙或附近分享传输文件。"
                : "浏览器不会直接访问蓝牙设备；这里调用系统分享面板，由系统通过蓝牙或附近分享传输文件。"}
            </p>
          </section>

          <div className="sync-stats">
            <div className="sync-stat">
              <span className="sync-stat__icon"><Icon name="notes" /></span>
              <span className="sync-stat__text"><strong>{formatNumber(state.notes.length)}</strong><span>本机笔记</span></span>
            </div>
            <div className="sync-stat">
              <span className="sync-stat__icon"><Icon name="clock" /></span>
              <span className="sync-stat__text"><strong>{lan.lastSync ? formatShortDate(lan.lastSync) : "—"}</strong><span>最近同步</span></span>
            </div>
          </div>

          <div className="encryption-card">
            <span className="encryption-card__icon"><Icon name="lock" /></span>
            <div className="encryption-card__text">
              <strong>文件只走你选的方式</strong>
              <p>同步包只在两台设备之间传输；不经过萌记服务器，适合没有 Wi-Fi 的时候。</p>
            </div>
          </div>
        </>
      )}
    </main>
  );
}
