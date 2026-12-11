import type { Settings, ThemeSlot } from "./types";

export const STORAGE_KEY = "moenote.app.v1";

export function uid(prefix = "n"): string {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

export function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|blockquote|h[1-6])>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .replace(/\s+/g, " ")
    .trim();
}

export function wordCount(html: string): number {
  const text = stripHtml(html).replace(/\s+/g, "");
  return Array.from(text).length;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("zh-CN").format(value);
}

export function formatShortDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return `${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
}

export function formatShortDateWithYear(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return `${String(d.getFullYear()).slice(-2)}.${formatShortDate(value)}`;
}

export function formatDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

export function formatTime(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function formatDateTimeLocal(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

export function parseSize(value: string | undefined): number {
  if (!value) return 0;
  const match = value.trim().match(/^([\d.]+)\s*(B|KB|MB|GB)$/i);
  if (!match) return 0;
  const amount = Number(match[1]);
  if (!Number.isFinite(amount)) return 0;
  const unit = match[2].toUpperCase();
  const factor = unit === "GB" ? 1024 ** 3 : unit === "MB" ? 1024 ** 2 : unit === "KB" ? 1024 : 1;
  return Math.round(amount * factor);
}

export function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return "夜深了";
  if (hour < 11) return "早上好";
  if (hour < 13) return "中午好";
  if (hour < 18) return "下午好";
  return "晚上好";
}

export function normalizeHex(value: string): string | null {
  const text = String(value || "").trim();
  if (/^#[0-9a-f]{6}$/i.test(text)) return text.toUpperCase();
  if (/^#[0-9a-f]{3}$/i.test(text)) {
    return "#" + text.slice(1).split("").map((c) => c + c).join("").toUpperCase();
  }
  return null;
}

export function shiftHex(hex: string, target: number, weight: number): string {
  const value = normalizeHex(hex) || "#2E8B7E";
  const channels = [1, 3, 5].map((start) => parseInt(value.slice(start, start + 2), 16));
  return (
    "#" +
    channels
      .map((channel) => Math.round(channel + (target - channel) * weight).toString(16).padStart(2, "0"))
      .join("")
  );
}

export function colorLuminance(hex: string): number {
  const value = normalizeHex(hex) || "#000000";
  const channels = [1, 3, 5].map((start) => {
    const channel = parseInt(value.slice(start, start + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

export function applyCustomAccent(root: HTMLElement, hex: string, dark: boolean) {
  let primary = normalizeHex(hex) || "#2E8B7E";
  if (dark) {
    let guard = 0;
    while (colorLuminance(primary) < 0.4 && guard < 6) {
      primary = shiftHex(primary, 255, 0.24);
      guard += 1;
    }
  }
  let deep = dark ? shiftHex(primary, 255, 0.44) : shiftHex(primary, 0, 0.42);
  if (!dark) {
    let guard = 0;
    while (colorLuminance(deep) > 0.16 && guard < 6) {
      deep = shiftHex(deep, 0, 0.24);
      guard += 1;
    }
  }
  const r = parseInt(primary.slice(1, 3), 16);
  const g = parseInt(primary.slice(3, 5), 16);
  const b = parseInt(primary.slice(5, 7), 16);
  root.style.setProperty("--primary", primary);
  root.style.setProperty("--primary-deep", deep);
  root.style.setProperty("--primary-soft", `rgba(${r}, ${g}, ${b}, ${dark ? 0.2 : 0.15})`);
  root.style.setProperty("--primary-softer", `rgba(${r}, ${g}, ${b}, ${dark ? 0.1 : 0.08})`);
  root.style.setProperty("--shadow-primary", `0 10px 24px rgba(${r}, ${g}, ${b}, ${dark ? 0.28 : 0.3})`);
}

export function normalizeScene(scene: string): Settings["scene"] {
  return scene === "dusk" || scene === "night" || scene === "sea" ? scene : "dawn";
}

const LEGACY_CITY_LABELS: Record<string, string> = {
  tokyo: "东京",
  shanghai: "上海",
  kyoto: "京都",
  osaka: "大阪",
  sapporo: "札幌",
  hangzhou: "杭州",
};

export const CITY_SUGGESTIONS = [
  "东京",
  "上海",
  "北京",
  "杭州",
  "京都",
  "大阪",
  "札幌",
  "首尔",
  "新加坡",
  "香港",
  "台北",
  "伦敦",
  "巴黎",
  "纽约",
  "悉尼",
];

export function normalizeCity(value: unknown): string {
  if (typeof value !== "string") return "东京";
  const city = value.trim();
  if (!city) return "东京";
  return LEGACY_CITY_LABELS[city] || city;
}

export function themeImageMap(settings: Settings): Record<ThemeSlot, string> {
  if (settings.themePreset === "moe") {
    return {
      drawer: "/assets/moe-drawer.jpg",
      writing: "/assets/writing-bg.jpg",
      main: "/assets/main-bg.jpg",
      utility: "/assets/writing-bg.jpg",
    };
  }
  if (settings.themePreset === "custom") {
    const custom = settings.customImages;
    const first =
      settings.customFirstImage ||
      custom.drawer ||
      custom.writing ||
      custom.main ||
      custom.utility ||
      "";
    return {
      drawer: custom.drawer || first,
      writing: custom.writing || first,
      main: custom.main || first,
      utility: custom.utility || first,
    };
  }
  return { drawer: "", writing: "", main: "", utility: "" };
}

export const PAGE_SLOT: Record<string, ThemeSlot | undefined> = {
  notes: "main",
  favorites: "main",
  note: "main",
  reminders: "main",
  editor: "writing",
  files: "writing",
  settings: "writing",
  schedule: "utility",
  sync: "utility",
};

export const PATH_PAGE: Record<string, string> = {
  "/": "notes",
  "/note": "note",
  "/favorites": "favorites",
  "/editor": "editor",
  "/reminders": "reminders",
  "/schedule": "schedule",
  "/files": "files",
  "/sync": "sync",
  "/settings": "settings",
};

export function pageFromPath(pathname: string): string {
  if (pathname.startsWith("/note")) return "note";
  if (pathname.startsWith("/editor")) return "editor";
  if (pathname.startsWith("/favorites")) return "favorites";
  if (pathname.startsWith("/reminders")) return "reminders";
  if (pathname.startsWith("/schedule")) return "schedule";
  if (pathname.startsWith("/files")) return "files";
  if (pathname.startsWith("/sync")) return "sync";
  if (pathname.startsWith("/settings")) return "settings";
  return "notes";
}
