"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { Icon } from "@/components/Icon";
import { useI18n } from "@/lib/useI18n";
import { formatNumber, stripHtml, wordCount } from "@/lib/utils";
import type { Collection } from "@/lib/types";

const PRESET_COLORS = ["#d95484", "#669fce", "#6c9a77", "#c98228", "#8370c5", "#c4525c", "#4f8f70", "#a77b5e"];

export default function FavoritesPage() {
  const {
    state,
    addCollection,
    updateCollection,
    deleteCollection,
    toggleNoteInCollection,
    toast,
  } = useStore();
  const [openIds, setOpenIds] = useState<string[]>(() => state.collections[0] ? [state.collections[0].id] : []);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Collection | null>(null);
  const [name, setName] = useState("");
  const [color, setColor] = useState(PRESET_COLORS[0]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { t, shortDate } = useI18n();

  const collectionNotes = (collection: Collection) =>
    state.notes
      .filter((note) => note.favoriteIds.includes(collection.id))
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return new Date(b.date).getTime() - new Date(a.date).getTime();
      });

  const openDialog = (collection?: Collection) => {
    setEditing(collection || null);
    setName(collection?.title || "");
    setColor(collection?.color || PRESET_COLORS[0]);
    setConfirmDelete(false);
    setDialogOpen(true);
  };

  const save = () => {
    if (!name.trim()) {
      toast("给收藏夹起个名字吧", "danger");
      return;
    }
    if (editing) {
      updateCollection(editing.id, { title: name.trim().slice(0, 20), color });
      toast("收藏夹已更新", "success");
    } else {
      const id = addCollection(name.trim().slice(0, 20), color);
      setOpenIds((ids) => [...ids, id]);
      toast("收藏夹已创建", "success");
    }
    setDialogOpen(false);
  };

  const total = useMemo(() => state.collections.length, [state.collections.length]);

  return (
    <>
      <main className="app-main">
        <div className="favorites-head">
          <div className="page-head">
            <p className="page-kicker">COLLECTIONS</p>
            <h1 className="page-title">{t("收藏夹")}</h1>
            <p className="page-sub">{t("把喜欢的内容分门别类，像整理一盒彩色贴纸。")}</p>
          </div>
          <button className="favorites-add" type="button" onClick={() => openDialog()} aria-label={t("新建收藏夹")}>
            <Icon name="plus" />
          </button>
        </div>

        <div className="section-head">
          <h2 className="section-title">{t("我的收藏夹")}</h2>
          <span className="section-note">{formatNumber(total)}</span>
        </div>

        <div className="favorites-list">
          {state.collections.map((collection) => {
            const notes = collectionNotes(collection);
            const open = openIds.includes(collection.id);
            return (
              <article className={`collection${open ? " is-open" : ""}`} key={collection.id}>
                <div className="collection__head">
                  <button className="collection__edit" type="button" onClick={() => openDialog(collection)} aria-label={t("编辑收藏夹")}>
                    <Icon name="edit" className="icon--sm" />
                  </button>
                  <span className="collection__dot" style={{ "--collection-color": collection.color } as React.CSSProperties} />
                  <button
                    className="collection__toggle"
                    type="button"
                    aria-expanded={open}
                    aria-label={t(open ? "收起收藏夹" : "展开收藏夹")}
                    onClick={() => setOpenIds((ids) => open ? ids.filter((id) => id !== collection.id) : [...ids, collection.id])}
                  >
                    <span className="collection__names">
                      <span className="collection__title">
                        {collection.title}
                        {collection.isDefault ? <span className="collection__default">{t("默认")}</span> : null}
                      </span>
                      <span className="collection__count">{t("{n} 篇笔记", { n: notes.length })}</span>
                    </span>
                    <span className="collection__chevron"><Icon name="chevron-down" /></span>
                  </button>
                </div>
                <div className="collection__body">
                  {notes.length ? notes.map((note) => (
                    <div className="fav-swipe" key={note.id}>
                      <Link className="fav-note" href={`/note?id=${note.id}`}>
                        <p className="fav-note__title">{note.title}</p>
                        <p className="fav-note__excerpt">{stripHtml(note.content).slice(0, 20)}{stripHtml(note.content).length > 20 ? "…" : ""}</p>
                        <div className="fav-note__meta">
                          <span>{shortDate(note.date)}</span>
                          <span>·</span>
                          <span>{t("{n} 字", { n: formatNumber(wordCount(note.content)) })}</span>
                        </div>
                      </Link>
                      <button
                        className="fav-remove-inline"
                        type="button"
                        aria-label={t("移出收藏夹")}
                        title={t("移出收藏夹")}
                        onClick={() => {
                          toggleNoteInCollection(note.id, collection.id);
                          toast("已移出收藏夹", "success");
                        }}
                      >
                        <Icon name="x" className="icon--sm" />
                      </button>
                    </div>
                  )) : <p className="collection__empty">{t("这个收藏夹还是空的，去笔记里收藏一点喜欢的内容吧。")}</p>}
                </div>
              </article>
            );
          })}
        </div>

        <button className="collection-new" type="button" style={{ marginTop: 12 }} onClick={() => openDialog()}>
          <span className="collection-new__icon"><Icon name="folder" /></span>
          <span className="collection-new__text">
            <strong>{t("新建收藏夹")}</strong>
            <small>{t("最多 20 个字 · 自定义颜色")}</small>
          </span>
        </button>
      </main>

      <div className={`dialog-layer${dialogOpen ? " is-open" : ""}`} aria-hidden={!dialogOpen}>
        <div className="dialog-scrim" onClick={() => setDialogOpen(false)} />
        <section className="dialog collection-dialog" role="dialog" aria-modal="true" aria-labelledby="collection-dialog-title">
          <div className="dialog__head">
            <div>
              <h2 className="dialog__title" id="collection-dialog-title">{t(editing ? "编辑收藏夹" : "新建收藏夹")}</h2>
              <p className="dialog__sub">{t("最多 20 个字")}</p>
            </div>
            <button className="dialog__close" type="button" onClick={() => setDialogOpen(false)} aria-label={t("关闭")}><Icon name="x" className="icon--sm" /></button>
          </div>
          <div className="field">
            <label htmlFor="collection-name">{t("收藏夹名称")}</label>
            <input className="input" id="collection-name" type="text" maxLength={20} placeholder={t("比如：星屑收藏")} autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />
            <span className="name-counter">{name.length} / 20</span>
          </div>
          <div className="field">
            <span className="field-label">{t("收藏夹颜色")}</span>
            <div className="color-presets">
              {PRESET_COLORS.map((item) => (
                <button
                  className="color-swatch"
                  type="button"
                  key={item}
                  style={{ "--swatch": item } as React.CSSProperties}
                  aria-pressed={color === item}
                  aria-label={item}
                  onClick={() => setColor(item)}
                >
                  <span />
                </button>
              ))}
              <label className="color-swatch color-swatch--custom" style={{ "--swatch": color } as React.CSSProperties} title={t("自定义颜色")}>
                <span />
                <input type="color" value={color} onChange={(event) => setColor(event.target.value)} aria-label={t("自定义收藏夹颜色")} />
              </label>
            </div>
            <div className="collection-dialog__preview">
              <span className="collection-preview__dot" style={{ "--preview-color": color } as React.CSSProperties} />
              <span>{name || t("新的收藏夹")}</span>
            </div>
          </div>
          <div className="collection-dialog__actions">
            {editing && !editing.isDefault ? (
              <button
                className={`collection-delete${confirmDelete ? " is-visible" : ""}`}
                type="button"
                onClick={() => {
                  if (!confirmDelete) {
                    setConfirmDelete(true);
                    return;
                  }
                  deleteCollection(editing.id);
                  setDialogOpen(false);
                  toast("收藏夹已删除", "success");
                }}
              >
                <Icon name="trash" className="icon--sm" /><span>{t(confirmDelete ? "确认删除" : "删除收藏夹")}</span>
              </button>
            ) : null}
            <button className="btn btn-ghost" type="button" onClick={() => setDialogOpen(false)}>{t("取消")}</button>
            <button className="btn btn-primary" type="button" onClick={save}><Icon name="check" /><span>{t("保存")}</span></button>
          </div>
        </section>
      </div>
    </>
  );
}
