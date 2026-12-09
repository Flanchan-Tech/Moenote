"use client";

import React, { useEffect, useMemo, useState } from "react";
import type { Note } from "@/lib/types";
import { useStore } from "@/lib/store";
import { useI18n } from "@/lib/useI18n";
import { stripHtml, wordCount } from "@/lib/utils";
import { buildDocx } from "@/lib/docx";
import { Icon } from "./Icon";

type Format = "md" | "txt" | "docx" | "pdf";

function downloadBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function download(name: string, content: string, type = "text/plain;charset=utf-8") {
  downloadBlob(name, new Blob([content], { type }));
}

function textFor(note: Note) {
  return stripHtml(note.content).replace(/\n{3,}/g, "\n\n").trim();
}

function markdownFor(note: Note) {
  const body = note.content
    .replace(/<h1[^>]*>(.*?)<\/h1>/gi, "# $1\n")
    .replace(/<h2[^>]*>(.*?)<\/h2>/gi, "## $1\n")
    .replace(/<h3[^>]*>(.*?)<\/h3>/gi, "### $1\n")
    .replace(/<strong[^>]*>(.*?)<\/strong>/gi, "**$1**")
    .replace(/<b[^>]*>(.*?)<\/b>/gi, "**$1**")
    .replace(/<em[^>]*>(.*?)<\/em>/gi, "*$1*")
    .replace(/<i[^>]*>(.*?)<\/i>/gi, "*$1*")
    .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, inner) =>
      stripHtml(String(inner)).split("\n").filter(Boolean).map((line) => `> ${line}`).join("\n")
    )
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, "- $1\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return `# ${note.title}\n\n${body}\n`;
}

export function ExportDialog({ note, onClose }: { note: Note; onClose: () => void }) {
  const { state, toast } = useStore();
  const { t } = useI18n();
  const [name, setName] = useState(note.title);
  const [format, setFormat] = useState<Format>("md");
  const words = useMemo(() => wordCount(note.content), [note.content]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const location = t(state.settings.exportLocation === "documents" ? "文档 / Moenote" : "下载文件夹");
  const safeName = (name || note.title || t("笔记")).replace(/[\\/:*?"<>|]/g, "-").trim();

  const handleExport = () => {
    if (format === "md") {
      download(`${safeName}.md`, markdownFor(note), "text/markdown;charset=utf-8");
    } else if (format === "txt") {
      download(`${safeName}.txt`, textFor(note));
    } else if (format === "docx") {
      downloadBlob(`${safeName}.docx`, buildDocx(safeName, note.content));
    } else {
      const popup = window.open("", "_blank");
      if (!popup) {
        toast(t("浏览器拦截了打印窗口，请允许弹窗后重试"), "danger");
        return;
      }
      popup.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${safeName}</title><style>body{font-family:-apple-system,"Microsoft YaHei",sans-serif;line-height:1.85;color:#2f3533;max-width:720px;margin:56px auto;padding:0 28px}h1{font-size:28px;margin-bottom:28px}blockquote{border-left:3px solid #2e8b7e;margin:22px 0;padding:4px 18px;color:#45504c;background:#f7f4ee}ul,ol{padding-left:24px}img{max-width:100%}</style></head><body><h1>${safeName}</h1>${note.content}</body></html>`);
      popup.document.close();
      popup.focus();
      window.setTimeout(() => popup.print(), 300);
    }
    toast(t("「{name}」已导出", { name: safeName }), "success");
    onClose();
  };

  const formats: { id: Format; badge: string; title: string; desc: string }[] = [
    { id: "md", badge: "MD", title: "Markdown", desc: "保留结构" },
    { id: "txt", badge: "TXT", title: "纯文本", desc: "轻巧通用" },
    { id: "docx", badge: "DOCX", title: "Word 文档", desc: "保留格式" },
    { id: "pdf", badge: "PDF", title: "PDF 文档", desc: "打印 / 分享" },
  ];

  return (
    <div className="sheet-layer is-open" role="presentation">
      <div className="dialog-scrim" onClick={onClose} />
      <section className="sheet export-sheet" role="dialog" aria-modal="true" aria-labelledby="export-title">
        <div className="sheet__handle" />
        <div className="row row--between" style={{ alignItems: "flex-start" }}>
          <div>
            <h2 className="sheet__title" id="export-title">{t("导出笔记")}</h2>
            <p className="sheet__sub">{t("选择文件名和格式，把这段心情带走。")}</p>
          </div>
          <button className="dialog__close" type="button" onClick={onClose} aria-label={t("关闭")}>
            <Icon name="x" className="icon--sm" />
          </button>
        </div>
        <div className="field" style={{ marginTop: 16 }}>
          <label htmlFor="export-name">{t("导出名称")}</label>
          <input className="input" id="export-name" type="text" maxLength={60} value={name} onChange={(event) => setName(event.target.value)} />
        </div>
        <div className="field">
          <span className="field-label">{t("导出格式")}</span>
          <div className="export-formats" role="group" aria-label={t("导出格式")}>
            {formats.map((item) => (
              <button
                className="format-btn"
                type="button"
                key={item.id}
                data-format={item.id}
                aria-pressed={format === item.id}
                onClick={() => setFormat(item.id)}
              >
                <span className="format-btn__badge">{item.badge}</span>
                <span className="format-btn__text"><strong>{t(item.title)}</strong><small>{t(item.desc)}</small></span>
              </button>
            ))}
          </div>
        </div>
        <div className="export-meta">
          <Icon name="folder" className="icon--sm" />
          <span>{location}</span>
          <span style={{ marginLeft: "auto", color: "var(--muted)" }}>
            {format === "pdf" ? t("会打开打印窗口，选择“存储为 PDF”即可。") : t("{n} 字 · 仅导出当前笔记", { n: words })}
          </span>
        </div>
        <div className="export-sheet__actions">
          <button className="btn btn-ghost" type="button" onClick={onClose}>{t("取消")}</button>
          <button className="btn btn-primary" type="button" onClick={handleExport}>
            <Icon name="download" />
            <span>{t("开始导出")}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
