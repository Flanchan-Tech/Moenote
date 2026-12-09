"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useStore } from "@/lib/store";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "@/components/Icon";
import { formatNumber, wordCount } from "@/lib/utils";
import type { Collection } from "@/lib/types";

function NoteScreen() {
  const params = useSearchParams();
  const noteId = params.get("id") || "";
  const router = useRouter();
  const { state, saveNote, toast } = useStore();
  const { t, tag, shortDate } = useI18n();
  const longDate = (value: string) => new Intl.DateTimeFormat(tag, { year: "numeric", month: "long", day: "numeric" }).format(new Date(value));
  const note = state.notes.find((item) => item.id === noteId);
  const [reading, setReading] = useState(false);
  const collections = useMemo<Collection[]>(
    () =>
      note
        ? note.favoriteIds
            .map((id) => state.collections.find((collection) => collection.id === id))
            .filter((collection): collection is Collection => Boolean(collection))
        : [],
    [note, state.collections]
  );

  useEffect(() => {
    if (!note) return;
    document.title = `${note.title} · ${t("萌记")} Moenote`;
  }, [note, t]);

  useEffect(() => {
    document.body.classList.toggle("reading", reading);
    const topbar = document.querySelector<HTMLElement>(".app-topbar");
    if (topbar) topbar.style.display = reading ? "none" : "";
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && reading) setReading(false);
    };
    document.addEventListener("keydown", handleKey);
    return () => {
      document.body.classList.remove("reading");
      if (topbar) topbar.style.display = "";
      document.removeEventListener("keydown", handleKey);
    };
  }, [reading]);

  if (!note) {
    return (
      <main className="app-main note-main">
        <section className="note-empty">
          <img src="/assets/mascot.svg" alt={t("趴在笔记本上打盹的小猫")} />
          <h1>{t("这张纸飞走了")}</h1>
          <p>{t("这篇笔记可能已经被删除，去写一条新的吧。")}</p>
          <Link className="btn btn-primary" href="/editor"><Icon name="plus" /><span>{t("新建笔记")}</span></Link>
        </section>
      </main>
    );
  }

  return (
    <>
      <button className="reading-exit" type="button" onClick={() => setReading(false)}>
        <Icon name="x" className="icon--sm" />
        <span>{t("退出阅读")}</span>
      </button>
      <main className="app-main note-main">
        <div className="note-toolbar">
          <button className="note-back" type="button" onClick={() => { if (window.history.length > 1) router.back(); else router.push("/"); }} aria-label={t("返回")}>
            <Icon name="arrow-left" />
          </button>
          <div className="note-toolbar__actions">
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => {
                saveNote({ id: note.id, title: note.title, content: note.content, pinned: note.pinned, favoriteIds: note.favoriteIds });
                toast("笔记已保存", "success");
              }}
            >
              <Icon name="save" /><span>{t("保存")}</span>
            </button>
            <Link className="btn btn-primary" href={`/editor?id=${note.id}`}>
              <Icon name="edit" /><span>{t("编辑")}</span>
            </Link>
            <button className={`btn btn-soft${reading ? " is-active" : ""}`} type="button" onClick={() => setReading((value) => !value)}>
              <Icon name="eye" /><span>{t(reading ? "退出阅读" : "阅读模式")}</span>
            </button>
          </div>
        </div>

        <article className="note-sheet">
          <span className="note-tape" aria-hidden="true" />
          <header className="note-head">
            <p className="note-kicker">PRIVATE NOTE · {shortDate(note.date)}</p>
            <h1 className="note-title">{note.title}</h1>
            <div className="note-meta">
              <span>{t("{n} 字", { n: formatNumber(wordCount(note.content)) })}</span>
              <span className="dot" />
              <span>{longDate(note.date)}</span>
              {collections.map((collection) => (
                <span className="note-collection-tag" style={{ "--tag": collection.color } as React.CSSProperties} key={collection.id}>
                  <i />{collection.title}
                </span>
              ))}
            </div>
          </header>
          <div className="note-rule" aria-hidden="true"><span>MOE NOTE</span></div>
          <div className="note-body" dangerouslySetInnerHTML={{ __html: note.content }} />
          <footer className="note-sign">
            <span className="note-sign__mark"><Icon name="sparkles" className="icon--xs" /><span>Moenote</span></span>
            <span>{longDate(note.date)}</span>
          </footer>
        </article>
      </main>
    </>
  );
}

export default function NotePage() {
  return (
    <Suspense fallback={<main className="app-main note-main" />}>
      <NoteScreen />
    </Suspense>
  );
}
