"use client";

import React, { useEffect, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { Icon } from "@/components/Icon";
import { DEFAULT_SIGNATURE } from "@/lib/defaults";
import { useI18n } from "@/lib/useI18n";
import { backupFilename, buildBackup, readBackupFile, restoreBackup, saveBackupFile } from "@/lib/backup";
import { CITY_SUGGESTIONS, formatBytes, normalizeCity } from "@/lib/utils";
import { WEATHER_PROVIDERS } from "@/lib/weather";
import type { Accent, ThemeSlot, WeatherProvider } from "@/lib/types";

declare global {
  interface Window {
    MoenoteLocation?: { requestCity?: () => void };
    MoenoteLocationNative?: { onEvent?: (raw: string) => void };
  }
}

const ACCENTS: { id: Accent; color: string; label: string }[] = [
  { id: "teal", color: "#2e8b7e", label: "Moenote Teal" },
  { id: "sakura", color: "#d95484", label: "Sakura" },
  { id: "sky", color: "#4f8bc4", label: "Sky" },
  { id: "matcha", color: "#628f6d", label: "Matcha" },
  { id: "yuzu", color: "#c98228", label: "Yuzu" },
  { id: "lavender", color: "#8370c5", label: "Lavender" },
];

const SLOTS: { id: ThemeSlot; label: string; scope: string; accept: string }[] = [
  { id: "drawer", label: "侧滑栏", scope: "侧滑菜单", accept: "image/*" },
  { id: "writing", label: "新建笔记 / 文件 / 设置", scope: "新建笔记、文件、设置", accept: "image/*" },
  { id: "main", label: "主页 / 收藏 / 笔记 / 提醒", scope: "主页、收藏、查看笔记、提醒事项", accept: "image/*" },
  { id: "utility", label: "日程 / 同步", scope: "日程表、跨设备同步", accept: "image/*" },
];

function compressImage(file: File, maxEdge: number): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("not an image"));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("image load failed"));
      image.onload = () => {
        let width = image.naturalWidth || 1;
        let height = image.naturalHeight || 1;
        const scale = Math.min(1, maxEdge / Math.max(width, height));
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        if (!context) {
          resolve(String(reader.result));
          return;
        }
        context.fillStyle = "#fffaf2";
        context.fillRect(0, 0, width, height);
        context.drawImage(image, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.84));
      };
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function SettingsPage() {
  const { state, updateSettings, applyPreset, importAppState, toast } = useStore();
  const { t, locale } = useI18n();
  const s = state.settings;
  const signatureValue = s.signature === DEFAULT_SIGNATURE ? t(DEFAULT_SIGNATURE) : s.signature;
  const weatherProvider = WEATHER_PROVIDERS.find((item) => item.id === s.weatherProvider) || WEATHER_PROVIDERS[0];
  const [name, setName] = useState(s.name);
  const [busySlot, setBusySlot] = useState<ThemeSlot | null>(null);
  const [locating, setLocating] = useState(false);
  const [backupBusy, setBackupBusy] = useState<"backup" | "restore" | null>(null);
  const fileInputs = useRef<Record<string, HTMLInputElement | null>>({});
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handler = (raw: string) => {
      try {
        const event = JSON.parse(raw) as { type?: string; city?: string; message?: string };
        if (event.type === "city" && event.city) {
          updateSettings({ city: normalizeCity(event.city) });
          setLocating(false);
          toast(t("已定位到{city}", { city: event.city }), "success");
        } else if (event.type === "error") {
          setLocating(false);
          toast(t(event.message || "暂时无法获取定位"), "danger");
        }
      } catch {
        /* ignore malformed native event */
      }
    };
    window.MoenoteLocationNative = { onEvent: handler };
    return () => {
      if (window.MoenoteLocationNative?.onEvent === handler) {
        delete window.MoenoteLocationNative;
      }
    };
  }, [t, toast, updateSettings]);

  const locateCity = () => {
    const bridge = window.MoenoteLocation;
    if (!bridge?.requestCity) {
      toast("当前环境不支持定位，请直接输入城市名", "danger");
      return;
    }
    setLocating(true);
    toast("正在获取手机定位…", "success");
    bridge.requestCity();
  };

  const backupToFile = async () => {
    if (backupBusy) return;
    setBackupBusy("backup");
    toast(t("正在打包备份…"), "info");
    try {
      const backup = await buildBackup(state);
      const json = JSON.stringify(backup);
      const size = new Blob([json]).size;
      const mode = await saveBackupFile(backupFilename(), json);
      if (mode === "native") {
        toast(t("已打开保存窗口，请选择保存位置"), "info");
      } else {
        toast(t("备份已保存（{count} 个文件，{size}）", {
          count: backup.files.length,
          size: formatBytes(size),
        }), "success");
      }
    } catch (reason) {
      toast(t("备份失败：{message}", {
        message: t(reason instanceof Error ? reason.message : "未知错误"),
      }), "danger");
    } finally {
      setBackupBusy(null);
    }
  };

  const restoreFromFile = async (file: File) => {
    if (backupBusy) return;
    if (!window.confirm(t("还原会覆盖当前萌记里的所有数据，确定继续吗？"))) return;
    setBackupBusy("restore");
    toast(t("正在还原备份…"), "info");
    try {
      const raw = await readBackupFile(file);
      const next = await restoreBackup(raw);
      importAppState(next);
      toast(t("备份已还原，正在刷新…"), "success");
      window.setTimeout(() => window.location.reload(), 700);
    } catch (reason) {
      toast(t("还原失败：{message}", {
        message: t(reason instanceof Error ? reason.message : "备份文件无效或损坏"),
      }), "danger");
      setBackupBusy(null);
    }
  };

  useEffect(() => {
    setName(s.name);
  }, [s.name]);

  useEffect(() => {
    document.title = "设置 · 萌记 Moenote";
  }, []);

  const handleAvatar = async (file: File) => {
    try {
      const dataUrl = await compressImage(file, 512);
      updateSettings({ avatar: dataUrl });
      toast("头像已更新", "success");
    } catch {
      toast("头像读取失败，请换一张图片", "danger");
    }
  };

  const handleSlot = async (slot: ThemeSlot, file: File) => {
    if (file.size > 8 * 1024 * 1024) {
      toast("图片有点大，请换一张 8MB 以内的图片", "danger");
      return;
    }
    setBusySlot(slot);
    try {
      const dataUrl = await compressImage(file, 1600);
      const enteringCustom = s.themePreset !== "custom";
      const nextImages = { ...s.customImages, [slot]: dataUrl };
      updateSettings({
        customImages: nextImages,
        customFirstImage: s.customFirstImage || dataUrl,
        ...(enteringCustom
          ? { themePreset: "custom", theme: "light", accent: "custom", customAccent: "#FFFFFF", scene: "dawn" }
          : {}),
      });
      toast("自定义主题图片已更新", "success");
    } catch {
      toast("图片读取失败，请换一张图片", "danger");
    } finally {
      setBusySlot(null);
    }
  };

  const hasCustomImages = Object.values(s.customImages).some(Boolean);

  return (
    <main className="app-main">
      <div className="page-head">
        <p className="page-kicker">PREFERENCES</p>
        <h1 className="page-title">{t("设置")}</h1>
        <p className="page-sub">{t("把萌记调成你喜欢的样子。")}</p>
      </div>

      <div className="settings-stack">
        <section className="settings-card">
          <div className="settings-card__head">
            <span className="settings-card__icon"><Icon name="user" /></span>
            <div className="settings-card__heading">
              <h2 className="settings-card__title">{t("个人资料")}</h2>
              <p className="settings-card__sub">{t("这是只属于你的萌记")}</p>
            </div>
          </div>
          <div className="profile-row">
            <div className="profile-avatar">
              <img src={s.avatar} alt={`${s.name} ${t("头像")}`} />
              <label className="avatar-change" title={t("更换头像")}>
                <Icon name="image" />
                <input type="file" accept="image/*" aria-label={t("更换头像")} onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void handleAvatar(file);
                  event.target.value = "";
                }} />
              </label>
            </div>
            <div className="profile-fields">
              <label htmlFor="settings-name">{t("昵称")}</label>
              <input
                className="profile-name"
                id="settings-name"
                type="text"
                maxLength={16}
                autoComplete="off"
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  updateSettings({ name: event.target.value || "萌奈" });
                }}
                onBlur={() => {
                  if (!name.trim()) {
                    setName("萌奈");
                    updateSettings({ name: "萌奈" });
                  }
                }}
              />
              <span className="field-hint">{t("显示在顶栏和侧滑栏")}</span>
              <label htmlFor="settings-signature">{t("个人签名")}</label>
              <input
                className="profile-name"
                id="settings-signature"
                type="text"
                maxLength={48}
                autoComplete="off"
                placeholder={t(DEFAULT_SIGNATURE)}
                value={signatureValue}
                onChange={(event) => updateSettings({ signature: event.target.value })}
                onBlur={() => {
                  if (!s.signature.trim()) updateSettings({ signature: DEFAULT_SIGNATURE });
                }}
              />
              <span className="field-hint">{t("显示在侧滑栏昵称下方")}</span>
            </div>
          </div>
        </section>

        <section className="settings-card">
          <div className="settings-card__head">
            <span className="settings-card__icon"><Icon name="palette" /></span>
            <div className="settings-card__heading">
              <h2 className="settings-card__title">{t("外观")}</h2>
              <p className="settings-card__sub">{t("把界面调成喜欢的样子")}</p>
            </div>
          </div>

          <div className="settings-row">
            <div className="settings-row__label"><strong>{t("应用语言")}</strong><span>简体中文 / English / 日本語</span></div>
            <div className="segmented">
              <button type="button" aria-pressed={s.locale === "zh"} onClick={() => updateSettings({ locale: "zh" })}>简体中文</button>
              <button type="button" aria-pressed={s.locale === "en"} onClick={() => updateSettings({ locale: "en" })}>English</button>
              <button type="button" aria-pressed={s.locale === "ja"} onClick={() => updateSettings({ locale: "ja" })}>日本語</button>
            </div>
          </div>

          <div className="settings-row settings-row--block">
            <div className="settings-row__label">
              <strong>{t("主题预设")}</strong>
              <span>{t("三套完整主题，也可以上传自己的四张图片。")}</span>
            </div>
            <div className="theme-presets">
              {[
                { id: "moe" as const, className: "moe", title: "看板娘", sub: "青瓷 · 明亮", art: "/assets/main-bg.jpg" },
                { id: "night" as const, className: "night", title: "夜樱", sub: "深色 · 紫", art: "/assets/scene.svg" },
                { id: "mist" as const, className: "mist", title: "晨雾", sub: "浅色 · 粉", art: "/assets/scene.svg" },
              ].map((preset) => (
                <button
                  className={`theme-preset theme-preset--${preset.className}`}
                  type="button"
                  key={preset.id}
                  aria-pressed={s.themePreset === preset.id}
                  onClick={() => applyPreset(preset.id)}
                >
                  <span className="theme-preset__art"><img className={preset.className === "night" ? "theme-preset__img--night" : preset.className === "mist" ? "theme-preset__img--mist" : ""} src={preset.art} alt="" /></span>
                  <span className="theme-preset__meta"><strong>{t(preset.title)}</strong><small>{t(preset.sub)}</small></span>
                  <span className="theme-preset__check"><Icon name="check" /></span>
                </button>
              ))}
            </div>
          </div>

          <div className="settings-row settings-row--block">
            <div className="settings-row__label"><strong>{t("主题色")}</strong></div>
            <div className="theme-swatches">
              {ACCENTS.map((accent) => (
                <button
                  className="theme-swatch"
                  type="button"
                  key={accent.id}
                  style={{ "--swatch": accent.color } as React.CSSProperties}
                  aria-label={accent.label}
                  aria-pressed={s.accent === accent.id}
                  onClick={() => updateSettings({ accent: accent.id })}
                >
                  <span /><Icon name="check" />
                </button>
              ))}
              <label className="theme-swatch theme-swatch--custom" style={{ "--swatch": s.customAccent } as React.CSSProperties} aria-pressed={s.accent === "custom"} title={t("自定义")}>
                <span className="theme-swatch__rainbow"><span style={{ "--swatch": s.customAccent } as React.CSSProperties} /></span>
                <input type="color" value={s.customAccent.toLowerCase()} aria-label={t("自定义主题色")} onChange={(event) => updateSettings({ accent: "custom", customAccent: event.target.value.toUpperCase() })} />
                <Icon name="check" />
              </label>
            </div>
            <p className="field-hint accent-hint">{t("拖动色板自定义主题色，侧滑栏与看板娘会同步换色。")}</p>
          </div>

          <div className="settings-row">
            <div className="settings-row__label"><strong>{t("深色模式")}</strong><span>{t("夜晚也可以用")}</span></div>
            <label className="switch">
              <input type="checkbox" checked={s.theme === "dark"} onChange={(event) => updateSettings({ theme: event.target.checked ? "dark" : "light" })} />
              <span className="switch__track" />
            </label>
          </div>

          <div className="settings-row settings-row--block">
            <div className="settings-row__label">
              <strong>{t("自定义主题图片")}</strong>
              <span>{t("四张图分别用于：侧滑栏；新建笔记 / 文件 / 设置；主页 / 收藏 / 查看笔记 / 提醒事项；日程 / 同步。")}</span>
            </div>
            <div className="theme-uploads">
              {SLOTS.map((slot) => {
                const image = s.customImages[slot.id];
                return (
                  <label className={`theme-upload${image ? " has-image" : ""}`} key={slot.id}>
                    <span className="theme-upload__preview" style={image ? { backgroundImage: `url("${image}")` } : undefined}>
                      {!image ? <Icon name="image-bg" /> : null}
                    </span>
                    <span className="theme-upload__label">{t(slot.label)}</span>
                    <span className="theme-upload__scope">{t(slot.scope)}</span>
                    <span className="theme-upload__badge">{busySlot === slot.id ? t("处理中…") : t("上传")}</span>
                    <input
                      ref={(node) => { fileInputs.current[slot.id] = node; }}
                      type="file"
                      accept={slot.accept}
                      aria-label={t("上传{label}背景", { label: t(slot.label) })}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) void handleSlot(slot.id, file);
                        event.target.value = "";
                      }}
                    />
                  </label>
                );
              })}
            </div>
            <p className="field-hint theme-upload-hint">{t("上传任意一张即进入自定义主题，主题色默认白色；缺少的页面会用第一张上传的图片补齐。")}</p>
            <div className="theme-custom-actions">
              <button className="btn btn-soft" type="button" disabled={!hasCustomImages || s.themePreset === "custom"} onClick={() => { applyPreset("custom"); toast("自定义主题已启用", "success"); }}>
                <Icon name="check" /><span>{t("应用自定义主题")}</span>
              </button>
              {s.themePreset === "custom" ? <span className="theme-custom-state">{t("自定义主题使用中")}</span> : null}
            </div>
          </div>

          <div className="settings-row settings-row--block">
            <div className="settings-row__label"><strong>{t("磨玻璃强度")}</strong><span>{t("数值越高，背景越朦胧")}</span></div>
            <div className="glass-control">
              <input
                className="glass-range"
                type="range"
                min="0"
                max="40"
                step="1"
                value={s.blur}
                style={{ "--fill": `${Math.round((s.blur / 40) * 100)}%` } as React.CSSProperties}
                aria-label={t("磨玻璃强度")}
                onChange={(event) => updateSettings({ blur: Number(event.target.value) })}
              />
              <span className="glass-value">{t("模糊 {n}px", { n: s.blur })}</span>
            </div>
          </div>
        </section>

        <section className="settings-card">
          <div className="settings-card__head">
            <span className="settings-card__icon"><Icon name="folder" /></span>
            <div className="settings-card__heading"><h2 className="settings-card__title">{t("数据与存储")}</h2><p className="settings-card__sub">{t("选择导出的笔记放在哪里")}</p></div>
          </div>
          <div className="settings-row">
            <div className="settings-row__label"><strong>{t("导出笔记位置")}</strong></div>
            <select className="select settings-select" aria-label={t("导出笔记位置")} value={s.exportLocation} onChange={(event) => updateSettings({ exportLocation: event.target.value as "downloads" | "documents" })}>
              <option value="downloads">{t("系统下载文件夹")}</option>
              <option value="documents">{t("文档 / Moenote")}</option>
            </select>
          </div>
          <div className="settings-row settings-row--block backup-row">
            <div className="settings-row__label">
              <strong>{t("一键备份")}</strong>
              <span>{t("把设置、文件、笔记、提醒和日程打包成一个本地 JSON 文件。")}</span>
            </div>
            <div className="backup-actions">
              <button className="btn btn-soft" type="button" onClick={() => void backupToFile()} disabled={backupBusy !== null}>
                <Icon name="download" />
                <span>{backupBusy === "backup" ? t("打包中…") : t("备份到文件")}</span>
              </button>
              <button className="btn btn-ghost" type="button" onClick={() => backupInputRef.current?.click()} disabled={backupBusy !== null}>
                <Icon name="upload" />
                <span>{backupBusy === "restore" ? t("还原中…") : t("从文件还原")}</span>
              </button>
            </div>
            <p className="field-hint">{t("备份包含天气 API Key，请妥善保管；还原会覆盖当前萌记数据。")}</p>
            <input
              ref={backupInputRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void restoreFromFile(file);
              }}
            />
          </div>
        </section>

        <section className="settings-card">
          <div className="settings-card__head">
            <span className="settings-card__icon"><Icon name="cloud-sun" /></span>
            <div className="settings-card__heading"><h2 className="settings-card__title">{t("天气")}</h2><p className="settings-card__sub">{t("天气卡片会使用这里的城市和提供商")}</p></div>
          </div>
          <div className="settings-row settings-row--block">
            <div className="settings-row__label">
              <strong>{t("天气提供商")}</strong>
              <span>{t(weatherProvider.hint)}</span>
            </div>
            <select
              className="select settings-select weather-provider-select"
              aria-label={t("天气提供商")}
              value={s.weatherProvider}
              onChange={(event) => updateSettings({ weatherProvider: event.target.value as WeatherProvider })}
            >
              {WEATHER_PROVIDERS.map((provider) => (
                <option value={provider.id} key={provider.id}>{t(provider.label)}</option>
              ))}
            </select>
          </div>
          {weatherProvider.needsKey ? (
            <div className="settings-row settings-row--block">
              <div className="settings-row__label">
                <strong>{t(weatherProvider.label)} API Key</strong>
                <span>{t("只保存在本机 localStorage，不会同步到其他设备")}</span>
              </div>
              <input
                className="input weather-key-input"
                type="password"
                autoComplete="off"
                spellCheck={false}
                placeholder={t("粘贴 API Key")}
                aria-label={`${t(weatherProvider.label)} API Key`}
                value={s.weatherApiKey}
                onChange={(event) => updateSettings({ weatherApiKey: event.target.value.trim() })}
              />
              {weatherProvider.keyUrl ? (
                <p className="field-hint weather-key-hint">
                  {t("还没有 Key？")}<a href={weatherProvider.keyUrl} target="_blank" rel="noreferrer">{t("去 {provider} 申请", { provider: t(weatherProvider.label).replace("（需 Key）", "") })}</a>
                </p>
              ) : null}
            </div>
          ) : null}
          <div className="settings-row settings-row--block">
            <div className="settings-row__label">
              <strong>{t("天气城市")}</strong>
              <span>{t("输入任意城市，或使用手机定位")}</span>
            </div>
            <div className="city-control">
              <input
                className="input city-input"
                type="text"
                list="city-suggestions"
                maxLength={24}
                autoComplete="off"
                placeholder={t("例如：北京、东京、London")}
                aria-label={t("天气城市")}
                value={s.city}
                onChange={(event) => updateSettings({ city: event.target.value })}
                onBlur={() => {
                  if (!s.city.trim()) updateSettings({ city: "东京" });
                }}
              />
              <button className="btn btn-soft city-locate" type="button" onClick={locateCity} disabled={locating}>
                <Icon name="pin" /><span>{locating ? t("定位中…") : t("定位")}</span>
              </button>
            </div>
            <datalist id="city-suggestions">
              {CITY_SUGGESTIONS.map((city) => <option value={city} key={city} />)}
            </datalist>
            <p className="field-hint">{t("天气数据来自第三方服务，需要联网；请求失败时显示上次缓存。")}</p>
          </div>
          <div className="settings-row">
            <div className="settings-row__label"><strong>{t("温度单位")}</strong></div>
            <div className="segmented">
              <button type="button" aria-pressed={s.tempUnit === "c"} onClick={() => updateSettings({ tempUnit: "c" })}>{t("摄氏度")}</button>
              <button type="button" aria-pressed={s.tempUnit === "f"} onClick={() => updateSettings({ tempUnit: "f" })}>{t("华氏度")}</button>
            </div>
          </div>
        </section>

        <section className="settings-card settings-card--about">
          <div className="settings-card__head">
            <span className="settings-card__icon"><Icon name="heart" /></span>
            <div className="settings-card__heading"><h2 className="settings-card__title">{t("关于")}</h2><p className="settings-card__sub">{t("关于萌记的一切")}</p></div>
          </div>
          <div className="settings-row">
            <div className="settings-row__label"><strong>{t("软件版本")}</strong></div>
            <span className="about-version">v1.4.9 · 2026.12</span>
          </div>
          <div className="settings-row">
            <div className="settings-row__label"><strong>{t("GitHub 地址")}</strong><span>github.com/Flanchan-Tech/Moenote</span></div>
            <a className="about-link" href="https://github.com/Flanchan-Tech/Moenote" target="_blank" rel="noreferrer"><Icon name="external" /><span>{t("打开链接")}</span></a>
          </div>
          <div className="settings-row">
            <div className="settings-row__label"><strong>{t("许可证")}</strong><span>CC BY-NC 4.0</span></div>
            <a className="about-link" href="https://github.com/Flanchan-Tech/Moenote/blob/main/LICENSE" target="_blank" rel="noreferrer"><Icon name="external" /><span>{t("查看")}</span></a>
          </div>
          <div className="about-foot">
            <Icon name="sparkles" className="icon--sm" />
            <span>{t("用一杯热可可和很多晚霞做成")}</span>
          </div>
        </section>
      </div>
    </main>
  );
}
