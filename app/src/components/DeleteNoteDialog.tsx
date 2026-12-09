"use client";

import React, { useEffect, useMemo } from "react";
import type { Note } from "@/lib/types";
import { formatShortDate, stripHtml, wordCount } from "@/lib/utils";
import { Icon } from "./Icon";

export function DeleteNoteDialog({
  note,
  onCancel,
  onConfirm,
}: {
  note: Note;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const excerpt = useMemo(() => {
    const text = stripHtml(note.content).replace(/\s+/g, " ").trim();
    return text.length > 56 ? `${text.slice(0, 56)}…` : text || "这篇笔记还没有正文。";
  }, [note.content]);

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
      <section className="sheet delete-sheet" role="dialog" aria-modal="true" aria-labelledby="delete-note-title">
        <div className="sheet__handle" />
        <div className="delete-sheet__head">
          <span className="delete-sheet__icon" aria-hidden="true"><Icon name="trash" /></span>
          <button className="dialog__close" type="button" onClick={onCancel} aria-label="关闭">
            <Icon name="x" className="icon--sm" />
          </button>
        </div>
        <h2 className="sheet__title" id="delete-note-title">删除这篇笔记？</h2>
        <p className="sheet__sub">删除后将无法恢复，确认要把它从萌记里拿走吗？</p>

        <div className="delete-note">
          <span className="delete-note__tape" aria-hidden="true" />
          <p className="delete-note__kicker">即将删除</p>
          <h3 className="delete-note__title">{note.title || "无标题笔记"}</h3>
          <p className="delete-note__excerpt">{excerpt}</p>
          <p className="delete-note__meta">
            {formatShortDate(note.date)} · {wordCount(note.content)} 字
          </p>
        </div>

        <div className="delete-sheet__actions">
          <button className="btn btn-ghost" type="button" onClick={onCancel}>
            <span>再想想</span>
          </button>
          <button className="btn btn-danger" type="button" onClick={onConfirm}>
            <Icon name="trash" />
            <span>删除笔记</span>
          </button>
        </div>
      </section>
    </div>
  );
}
