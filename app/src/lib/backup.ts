import type { AppState, FileItem, FileKind } from "./types";
import { getFileBlob, putFileBlob } from "./fileStore";

export const BACKUP_FORMAT = "moenote-backup";
export const BACKUP_VERSION = 1;

export interface BackupFileEntry extends FileItem {
  data?: string;
  mimeType?: string;
  missing?: boolean;
}

export interface BackupDocument {
  format: typeof BACKUP_FORMAT;
  version: number;
  app: "Moenote";
  exportedAt: string;
  state: {
    settings: AppState["settings"];
    notes: AppState["notes"];
    collections: AppState["collections"];
    reminders: AppState["reminders"];
    schedule: AppState["schedule"];
    files: AppState["files"];
  };
  files: BackupFileEntry[];
}

function mimeFromKind(kind: FileKind): string {
  if (kind === "pdf") return "application/pdf";
  if (kind === "image") return "image/jpeg";
  if (kind === "md") return "text/markdown";
  if (kind === "txt") return "text/plain";
  if (kind === "epub") return "application/epub+zip";
  if (kind === "doc") return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  return "application/octet-stream";
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error || new Error("文件读取失败"));
    reader.onload = () => {
      const result = String(reader.result || "");
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(data: string, mimeType: string): Blob {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mimeType || "application/octet-stream" });
}

export async function buildBackup(state: AppState): Promise<BackupDocument> {
  const files = await Promise.all(
    state.files.map(async (file): Promise<BackupFileEntry> => {
      try {
        const blob = await getFileBlob(file.id);
        if (!blob) return { ...file, missing: true };
        return {
          ...file,
          mimeType: blob.type || mimeFromKind(file.type),
          data: await blobToBase64(blob),
        };
      } catch {
        return { ...file, missing: true };
      }
    })
  );

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    app: "Moenote",
    exportedAt: new Date().toISOString(),
    state: {
      settings: state.settings,
      notes: state.notes,
      collections: state.collections,
      reminders: state.reminders,
      schedule: state.schedule,
      files: state.files,
    },
    files,
  };
}

export async function restoreBackup(raw: string): Promise<Partial<AppState>> {
  let parsed: Partial<BackupDocument>;
  try {
    parsed = JSON.parse(raw) as Partial<BackupDocument>;
  } catch {
    throw new Error("备份文件不是有效的 JSON");
  }
  if (parsed.format !== BACKUP_FORMAT || !parsed.state) {
    throw new Error("不是萌记备份文件");
  }
  if (typeof parsed.version === "number" && parsed.version > BACKUP_VERSION) {
    throw new Error("备份文件来自更高版本的萌记");
  }
  const state = parsed.state;
  if (!state.settings || !Array.isArray(state.notes) || !Array.isArray(state.collections) ||
      !Array.isArray(state.reminders) || !Array.isArray(state.schedule)) {
    throw new Error("备份内容不完整");
  }

  const files = Array.isArray(parsed.files) ? parsed.files : [];
  const restoredFiles: FileItem[] = [];
  for (const entry of files) {
    if (!entry || typeof entry.id !== "string") continue;
    const metadata: FileItem = {
      id: entry.id,
      name: typeof entry.name === "string" ? entry.name : entry.id,
      type: entry.type || "other",
      size: typeof entry.size === "string" ? entry.size : "0 B",
      sizeBytes: typeof entry.sizeBytes === "number" ? entry.sizeBytes : undefined,
      date: typeof entry.date === "string" ? entry.date : new Date().toISOString(),
      dataUrl: typeof entry.dataUrl === "string" ? entry.dataUrl : undefined,
    };
    restoredFiles.push(metadata);
    if (typeof entry.data === "string" && entry.data) {
      try {
        await putFileBlob(entry.id, base64ToBlob(entry.data, entry.mimeType || mimeFromKind(metadata.type)));
      } catch {
        // Keep the metadata; a missing blob will be reported when opened.
      }
    }
  }

  return {
    settings: state.settings,
    notes: state.notes,
    collections: state.collections,
    reminders: state.reminders,
    schedule: state.schedule,
    files: restoredFiles.length ? restoredFiles : state.files,
  };
}

export async function saveBackupFile(filename: string, json: string): Promise<"native" | "download"> {
  const blob = new Blob([json], { type: "application/json;charset=utf-8" });
  const native = (window as unknown as {
    MoenoteNative?: { saveFile?: (name: string, base64Data: string, mimeType: string) => void };
  }).MoenoteNative;
  if (native?.saveFile) {
    const base64 = await blobToBase64(blob);
    native.saveFile(filename, base64, "application/json");
    return "native";
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "download";
}

export function readBackupFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error || new Error("文件读取失败"));
    reader.onload = () => resolve(String(reader.result || ""));
    reader.readAsText(file);
  });
}

export function backupFilename(now = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `moenote-backup-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.json`;
}
