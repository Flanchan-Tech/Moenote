"use client";

import React, { useMemo, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { Icon } from "@/components/Icon";
import { FilePreview } from "@/components/FilePreview";
import { DeleteFileDialog } from "@/components/DeleteFileDialog";
import { deleteFileBlob, getFileBlob, putFileBlob } from "@/lib/fileStore";
import { useI18n } from "@/lib/useI18n";
import { useStorageUsage } from "@/lib/useStorage";
import { formatBytes, parseSize } from "@/lib/utils";
import type { FileItem, FileKind } from "@/lib/types";

const TYPE_META: Record<FileKind, { icon: string; color: string; label: string }> = {
  md: { icon: "file-text", color: "#8370c5", label: "MARKDOWN" },
  txt: { icon: "file-text", color: "#8a7a91", label: "TXT" },
  pdf: { icon: "file", color: "#d95484", label: "PDF" },
  image: { icon: "image-file", color: "#6c9a77", label: "IMAGE" },
  doc: { icon: "file-text", color: "#669fce", label: "DOC / DOCX" },
  epub: { icon: "file", color: "#b77a24", label: "EPUB" },
  other: { icon: "paperclip", color: "#8a7a91", label: "FILE" },
};

const IMAGE_EXTENSIONS = /^(png|jpe?g|gif|webp|bmp|heic|svg)$/i;
const DOCUMENT_EXTENSIONS = new Set(["txt", "md", "markdown", "pdf", "doc", "docx", "epub", "png", "jpg", "jpeg", "gif", "webp", "bmp", "heic", "svg"]);

function kindOf(name: string): FileKind {
  const ext = (name.split(".").pop() || "").toLowerCase();
  if (ext === "md" || ext === "markdown") return "md";
  if (ext === "txt") return "txt";
  if (ext === "pdf") return "pdf";
  if (IMAGE_EXTENSIONS.test(ext)) return "image";
  if (ext === "doc" || ext === "docx") return "doc";
  if (ext === "epub") return "epub";
  return "other";
}

function isSupported(name: string) {
  const ext = (name.split(".").pop() || "").toLowerCase();
  return DOCUMENT_EXTENSIONS.has(ext);
}

export default function FilesPage() {
  const { state, addFile, deleteFile, toast } = useStore();
  const { t } = useI18n();
  const [filter, setFilter] = useState<"all" | "documents" | "ebooks" | "images">("all");
  const [previewSource, setPreviewSource] = useState<{ file: FileItem; blob?: Blob; dataUrl?: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FileItem | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { usage: storage, refresh: refreshStorage } = useStorageUsage();

  const files = useMemo(
    () =>
      state.files.filter((file) => {
        if (filter === "all") return true;
        if (filter === "images") return file.type === "image";
        if (filter === "ebooks") return file.type === "epub";
        return file.type === "md" || file.type === "txt" || file.type === "pdf" || file.type === "doc";
      }),
    [state.files, filter]
  );

  const fileBytes = useMemo(
    () => state.files.reduce(
      (total, file) => total + (file.sizeBytes ?? (file.dataUrl ? parseSize(file.size) : 0)),
      0
    ),
    [state.files]
  );
  const noteBytes = useMemo(
    () => new TextEncoder().encode(JSON.stringify(state.notes)).length,
    [state.notes]
  );

  const native = storage?.source === "native";
  const total = storage?.total || 0;
  const used = total ? Math.max(total - (storage?.free || 0), 0) : storage?.app || 0;
  const appBytes = storage ? storage.app + (native ? storage.apk : 0) : fileBytes + noteBytes;
  const percent = total ? Math.min(100, (used / total) * 100) : 0;
  const storageLabel = !storage ? t("正在读取存储…") : native ? "PHONE STORAGE" : "APP STORAGE";

  const handleImport = async (fileList: FileList | null) => {
    if (!fileList?.length) return;
    for (const file of Array.from(fileList)) {
      if (!isSupported(file.name)) {
        toast(t("暂不支持打开该文件：{name}", { name: file.name }), "danger");
        continue;
      }
      const id = addFile({
        name: file.name,
        type: kindOf(file.name),
        size: formatBytes(file.size),
        sizeBytes: file.size,
        date: new Date().toISOString().slice(0, 10),
      });
      try {
        await putFileBlob(id, file);
        toast(t("已导入 {name}", { name: file.name }), "success");
      } catch (reason) {
        deleteFile(id);
        toast(reason instanceof Error ? reason.message : t("文件保存失败"), "danger");
      }
    }
    refreshStorage();
  };

  const confirmDelete = async () => {
    const file = deleteTarget;
    if (!file) return;
    setDeleteTarget(null);
    try {
      await deleteFileBlob(file.id);
    } catch {
      /* the app copy may already be gone; metadata cleanup below still applies */
    }
    deleteFile(file.id);
    refreshStorage();
    toast(t("已从萌记删除，手机源文件未受影响"), "success");
  };

  const openFile = async (file: FileItem) => {
    if (file.dataUrl) {
      setPreviewSource({ file, dataUrl: file.dataUrl });
      return;
    }
    try {
      const blob = await getFileBlob(file.id);
      if (!blob) {
        toast(t("「{name}」是示例文件，导入真实文件后可以打开", { name: file.name }), "info");
        return;
      }
      setPreviewSource({ file, blob });
    } catch (reason) {
      toast(reason instanceof Error ? reason.message : t("文件读取失败"), "danger");
    }
  };

  return (
    <>
      <main className="app-main">
        <div className="files-head">
          <div className="page-head">
            <p className="page-kicker">LITTLE ARCHIVE</p>
            <h1 className="page-title">{t("文件")}</h1>
            <p className="page-sub">{t("导出的笔记、图片和文档，都收在这里。")}</p>
          </div>
          <button className="files-import" type="button" onClick={() => inputRef.current?.click()} aria-label={t("导入文件")}>
            <Icon name="upload" />
          </button>
        </div>

        <section className="storage-card" aria-label={t("手机存储空间")}>
          <div
            className="storage-ring"
            style={{ "--storage-percent": `${percent}%` } as React.CSSProperties}
          >
            <div className="storage-ring__text"><strong>{Math.round(percent)}%</strong><span>{t("已用空间")}</span></div>
          </div>
          <div className="storage-info">
            <p className="storage-info__label">{storageLabel}</p>
            <p className="storage-info__value">
              {storage ? formatBytes(used) : "—"} <small>/ {total ? formatBytes(total) : t("读取中")}</small>
            </p>
            <div className="storage-info__bar" aria-hidden="true"><i style={{ width: `${percent}%` }} /></div>
            <p className="storage-info__breakdown">
              {t("萌记 {app} · 文件 {files} · 笔记 {notes}", {
                app: formatBytes(appBytes),
                files: formatBytes(fileBytes),
                notes: formatBytes(noteBytes),
              })}
            </p>
          </div>
        </section>

        <div className="section-head">
          <h2 className="section-title">{t("全部文件")}</h2>
          <span className="section-note">{files.length} FILES</span>
        </div>

        <div className="file-filters">
          {[
            { id: "all" as const, label: "全部文件" },
            { id: "documents" as const, label: "文档" },
            { id: "ebooks" as const, label: "电子书" },
            { id: "images" as const, label: "图片" },
          ].map((item) => (
            <button className={`chip${filter === item.id ? " is-active" : ""}`} type="button" key={item.id} aria-pressed={filter === item.id} onClick={() => setFilter(item.id)}>
              {t(item.label)}
            </button>
          ))}
        </div>

        <div className="section-head" style={{ marginTop: 12 }}>
          <span className="section-note">{t("文档 · 电子书 · 图片")}</span>
        </div>
        <p className="file-manage-hint">{t("点垃圾桶只会删除萌记里的副本，手机源文件不受影响。")}</p>

        <div className="file-list">
          {files.map((file) => {
            const meta = TYPE_META[file.type] || TYPE_META.other;
            const imported = file.sizeBytes !== undefined || Boolean(file.dataUrl);
            return (
              <div
                className="file-card"
                role="button"
                tabIndex={0}
                key={file.id}
                onClick={() => void openFile(file)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    void openFile(file);
                  }
                }}
                style={{ "--file-color": meta.color } as React.CSSProperties}
              >
                <span className="file-card__icon"><Icon name={meta.icon} /></span>
                <span className="file-card__info">
                  <span className="file-card__name">{file.name}</span>
                  <span className="file-card__meta">
                    <span>{meta.label}</span><span className="dot" /><span>{file.size}</span><span className="dot" /><span>{file.date}</span>
                  </span>
                </span>
                {imported ? (
                  <button
                    className="file-card__delete"
                    type="button"
                    aria-label={t("从萌记删除 {name}", { name: file.name })}
                    onClick={(event) => {
                      event.stopPropagation();
                      setDeleteTarget(file);
                    }}
                  >
                    <Icon name="trash" />
                  </button>
                ) : null}
                <span className="file-card__action"><Icon name="chevron-right" /></span>
              </div>
            );
          })}
        </div>

        {!files.length ? (
          <div className="empty-state file-empty">
            <img className="empty-state__art" src="/assets/mascot.svg" alt={t("趴在笔记本上打盹的小猫")} />
            <h2 className="empty-state__title">{t("这里还没有文件")}</h2>
            <p className="empty-state__desc">{t("导出一篇笔记，或从手机里导入图片、文档和电子书。")}</p>
            <button className="btn btn-primary" type="button" onClick={() => inputRef.current?.click()}>
              <Icon name="upload" /><span>{t("导入文件")}</span>
            </button>
          </div>
        ) : null}
      </main>
      <input
        ref={inputRef}
        type="file"
        hidden
        multiple
        accept="image/*,.txt,.md,.markdown,.pdf,.doc,.docx,.epub"
        onChange={(event) => {
          void handleImport(event.target.files);
          event.target.value = "";
        }}
      />
      {previewSource ? (
        <FilePreview source={previewSource} onClose={() => setPreviewSource(null)} />
      ) : null}
      {deleteTarget ? (
        <DeleteFileDialog
          file={deleteTarget}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => void confirmDelete()}
        />
      ) : null}
    </>
  );
}
