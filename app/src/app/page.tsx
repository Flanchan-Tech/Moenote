"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useStore } from "@/lib/store";
import { Icon } from "@/components/Icon";
import { ExportDialog } from "@/components/ExportDialog";
import { DeleteNoteDialog } from "@/components/DeleteNoteDialog";
import { useWeather } from "@/lib/useWeather";
import { useI18n } from "@/lib/useI18n";
import type { Note } from "@/lib/types";
import {
  formatNumber,
  greeting,
  stripHtml,
  wordCount,
} from "@/lib/utils";

export default function HomePage() {
  const {
    state,
    togglePin,
    toggleNoteFavorite,
    deleteNote,
    toast,
  } = useStore();
  const [query, setQuery] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | "pinned" | "favorite">("all");
  const [openNote, setOpenNote] = useState<string | null>(null);
  const [exportNote, setExportNote] = useState<Note | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Note | null>(null);
  const [emptyHint, setEmptyHint] = useState(false);
  const { t, shortDate } = useI18n();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.notes
      .filter((note) => {
        if (filter === "pinned" && !note.pinned) return false;
        if (filter === "favorite" && note.favoriteIds.length === 0) return false;
        if (!q) return true;
        return `${note.title} ${stripHtml(note.content)}`.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return new Date(b.date).getTime() - new Date(a.date).getTime();
      });
  }, [state.notes, query, filter]);

  const city = state.settings.city || "东京";
  const weather = useWeather(city, state.settings.weatherProvider, state.settings.weatherApiKey);
  const tempValue = weather.data?.tempC;
  const temp = typeof tempValue === "number"
    ? `${Math.round(state.settings.tempUnit === "f" ? tempValue * 9 / 5 + 32 : tempValue)}°`
    : "—";
  const weatherText = t(weather.data?.description
    || (weather.loading ? "获取中…" : weather.error ? "天气暂不可用" : "—"));
  const weatherIcon = weather.data?.icon || "cloud-sun";
  const isSearching = query.trim().length > 0;
  const greetingText = t(`${greeting()}，{name}`, { name: state.settings.name });

  const handleDelete = (note: Note) => {
    setOpenNote(null);
    setDeleteTarget(note);
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    deleteNote(deleteTarget.id);
    setDeleteTarget(null);
    toast("笔记已删除", "success");
  };

  return (
    <>
      <main className="app-main app-main--home">
        <div className="searchbar" role="search">
          <Icon name="search" className="searchbar__icon" />
          <input
            id="note-search"
            type="search"
            autoComplete="off"
            placeholder={t("搜索标题、内容或心情…")}
            aria-label={t("搜索笔记")}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setEmptyHint(false);
            }}
          />
          <button
            className="searchbar__btn"
            type="button"
            aria-label={t("筛选笔记")}
            aria-expanded={filterOpen}
            onClick={() => setFilterOpen((open) => !open)}
          >
            <Icon name="filter" className="icon--sm" />
          </button>
        </div>

        <div className={`home-filter-row${filterOpen ? " is-open" : ""}`}>
          {[
            { id: "all" as const, label: "全部笔记", icon: "notes" },
            { id: "pinned" as const, label: "置顶", icon: "pin" },
            { id: "favorite" as const, label: "收藏", icon: "star" },
          ].map((item) => (
            <button
              className={`chip${filter === item.id ? " is-active" : ""}`}
              type="button"
              key={item.id}
              aria-pressed={filter === item.id}
              onClick={() => setFilter(item.id)}
            >
              <Icon name={item.icon} />
              <span>{t(item.label)}</span>
            </button>
          ))}
        </div>

        <div className="home-greeting-row">
          <div className="home-greeting">
            <h1>{greetingText}</h1>
            <p>{t("把今天的心动，轻轻收进口袋。")}</p>
          </div>
          <button
            className="home-weather"
            type="button"
            onClick={weather.refresh}
            aria-label={t("刷新天气：{city} {text}", { city, text: weatherText })}
            title={weather.error || t("点击刷新天气 · {city}", { city })}
          >
            <span className="home-weather__icon"><Icon name={weatherIcon} /></span>
            <span className="home-weather__text">
              <span className="home-weather__temp">{temp}</span>
              <span className="home-weather__city">{city} · {weatherText}</span>
            </span>
          </button>
        </div>

        <div className="section-head">
          <h2 className="section-title"><span>{t("全部笔记")}</span> <span className="home-count">{filtered.length}</span></h2>
        </div>

        <div className="note-stack">
          {filtered.map((note) => {
            const excerpt = stripHtml(note.content);
            const preview = excerpt.length > 20 ? excerpt.slice(0, 20) + "…" : excerpt;
            const open = openNote === note.id;
            return (
              <div className={`swipe-shell${open ? " is-open" : ""}`} key={note.id}>
                <div className="swipe-actions" aria-hidden={!open}>
                  <button className="swipe-action swipe-action--pin" type="button" onClick={() => { togglePin(note.id); toast(note.pinned ? "已取消置顶" : "已置顶", "success"); setOpenNote(null); }}>
                    <Icon name="pin" /><span>{t(note.pinned ? "取消置顶" : "置顶")}</span>
                  </button>
                  <button className="swipe-action swipe-action--star" type="button" onClick={() => { toggleNoteFavorite(note.id); toast(note.favoriteIds.length ? "已取消收藏" : "已加入收藏", "success"); setOpenNote(null); }}>
                    <Icon name="star" /><span>{t("收藏")}</span>
                  </button>
                  <button className="swipe-action swipe-action--export" type="button" onClick={() => { setExportNote(note); setOpenNote(null); }}>
                    <Icon name="export" /><span>{t("导出")}</span>
                  </button>
                  <button className="swipe-action swipe-action--delete" type="button" onClick={() => handleDelete(note)}>
                    <Icon name="trash" /><span>{t("删除")}</span>
                  </button>
                </div>
                <div className="note-card">
                  <Link className="note-card__link" href={`/note?id=${note.id}`} aria-label={note.title} />
                  <div className="note-card__top">
                    <h2 className="note-card__title">
                      {note.pinned ? <span className="pin-tag"><Icon name="pin" />{t("置顶")}</span> : null}
                      {note.title}
                    </h2>
                    <span className="note-card__date">{shortDate(note.date)}</span>
                  </div>
                  <p className="note-card__excerpt">{preview}</p>
                  <div className="note-card__meta">
                    <span>{t("{n} 字", { n: formatNumber(wordCount(note.content)) })}</span>
                    <span className="dot" />
                    <span>{t("更新于 {date}", { date: shortDate(note.updated || note.date) })}</span>
                    <button className="note-card__grip" type="button" aria-label={t("管理笔记")} onClick={() => setOpenNote(open ? null : note.id)}>
                      <Icon name="more" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {!filtered.length ? (
          <div className="empty-state home-empty">
            <img className="empty-state__art" src="/assets/mascot.svg" alt={t("趴在笔记本上打盹的小猫")} />
            <h2 className="empty-state__title">{t(isSearching ? "没有找到相关笔记" : "还没有写下第一笔")}</h2>
            <p className="empty-state__desc">
              {t(isSearching ? "换一个关键词，或者去写一条新的。" : "今天的心情、路边的小花、没说完的话，都值得被收进口袋。")}
            </p>
            {isSearching ? (
              <button className="btn btn-primary" type="button" onClick={() => setQuery("")}>
                <Icon name="x" /><span>{t("清空搜索")}</span>
              </button>
            ) : (
              <Link className="btn btn-primary" href="/editor">
                <Icon name="plus" /><span>{t("新建笔记")}</span>
              </Link>
            )}
          </div>
        ) : null}
      </main>

      <Link className="fab" href="/editor">
        <span className="fab__plus"><Icon name="plus" /></span>
        <span>{t("新建笔记")}</span>
      </Link>

      {exportNote ? <ExportDialog note={exportNote} onClose={() => setExportNote(null)} /> : null}
      {deleteTarget ? (
        <DeleteNoteDialog
          note={deleteTarget}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={confirmDelete}
        />
      ) : null}
    </>
  );
}
