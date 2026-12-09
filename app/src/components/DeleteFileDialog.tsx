"use client";

import React, { useEffect } from "react";
import { Icon } from "@/components/Icon";
import { useI18n } from "@/lib/useI18n";
import type { FileItem, FileKind } from "@/lib/types";

const TYPE_META: Record<FileKind, { icon: string; label: string }> = {
  md: { icon: "file-text", label: "MARKDOWN" },
  txt: { icon: "file-text", label: "TXT" },
  pdf: { icon: "file", label: "PDF" },
  image: { icon: "image-file", label: "IMAGE" },
  doc: { icon: "file-text", label: "DOC / DOCX" },
  epub: { icon: "file", label: "EPUB" },
  other: { icon: "paperclip", label: "FILE" },
};

export function DeleteFileDialog({
  file,
  onCancel,
  onConfirm,
}: {
  file: FileItem;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const meta = TYPE_META[file.type] || TYPE_META.other;
  const { t } = useI18n();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className="sheet-layer is-open" role="presentation">
      <div className="dialog-scrim" onClick={onCancel} />
      <section className="sheet delete-sheet file-delete-sheet" role="dialog" aria-modal="true" aria-labelledby="delete-file-title">
        <div className="sheet__handle" />
        <div className="delete-sheet__head">
          <span className="delete-sheet__icon" aria-hidden="true"><Icon name="trash" /></span>
          <button className="dialog__close" type="button" onClick={onCancel} aria-label={t("关闭")}>
            <Icon name="x" className="icon--sm" />
          </button>
        </div>
        <h2 className="sheet__title" id="delete-file-title">{t("从萌记删除这个文件？")}</h2>
        <p className="sheet__sub">{t("只会删掉萌记里的这份副本，手机里的源文件不会被删除。")}</p>

        <div className="file-delete__item">
          <span className="file-delete__icon"><Icon name={meta.icon} /></span>
          <span className="file-delete__info">
            <strong>{file.name}</strong>
            <span>{meta.label} · {file.size} · {file.date}</span>
          </span>
        </div>

        <div className="delete-sheet__actions">
          <button className="btn btn-ghost" type="button" onClick={onCancel}>
            <span>{t("取消")}</span>
          </button>
          <button className="btn btn-danger" type="button" onClick={onConfirm}>
            <Icon name="trash" />
            <span>{t("从萌记删除")}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
