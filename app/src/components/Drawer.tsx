"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStore, useThemeImages } from "@/lib/store";
import { useI18n } from "@/lib/useI18n";
import { DEFAULT_SIGNATURE } from "@/lib/defaults";
import type { Locale } from "@/lib/types";
import { Icon } from "./Icon";

const QUOTE_FALLBACKS: Record<Locale, { text: string; source: string }[]> = {
  zh: [
    { text: "今日も、小さな幸せを集めよう。", source: "萌记手帖" },
    { text: "愿为西南风，长逝入君怀。", source: "曹植《明月上高楼》" },
    { text: "把日子过成一首很短的诗。", source: "萌记手帖" },
    { text: "雨の日は、雨の音を聞く。", source: "萌记手帖" },
  ],
  en: [
    { text: "Collect the small joys of today.", source: "Moenote Notes" },
    { text: "Listen to the rain on a rainy day.", source: "Moenote Notes" },
    { text: "Turn ordinary days into a short poem.", source: "Moenote Notes" },
    { text: "A quiet page is still worth keeping.", source: "Moenote Notes" },
  ],
  ja: [
    { text: "今日も、小さな幸せを集めよう。", source: "萌記手帖" },
    { text: "雨の日は、雨の音を聞く。", source: "萌記手帖" },
    { text: "日々を、短い詩のように。", source: "萌記手帖" },
    { text: "何気ない一日も、やさしく残しておきたい。", source: "萌記手帖" },
  ],
};

const NAV = [
  { href: "/", page: "notes", label: "笔记", icon: "notes" },
  { href: "/favorites", page: "favorites", label: "收藏", icon: "star" },
  { href: "/files", page: "files", label: "文件", icon: "folder" },
  { href: "/reminders", page: "reminders", label: "提醒事项", icon: "bell" },
  { href: "/schedule", page: "schedule", label: "日程表", icon: "calendar" },
  { href: "/sync", page: "sync", label: "局域网同步", icon: "sync" },
  { href: "/settings", page: "settings", label: "设置", icon: "settings" },
];

export function Drawer() {
  const standalone = process.env.NEXT_PUBLIC_STANDALONE === "true";
  const pathname = usePathname() || "/";
  const { state, drawerOpen, setDrawerOpen } = useStore();
  const { t, locale } = useI18n();
  const quotes = QUOTE_FALLBACKS[locale];
  const images = useThemeImages();
  const [quote, setQuote] = useState(QUOTE_FALLBACKS[locale][0]);
  const [loading, setLoading] = useState(false);
  const segment = pathname.replace(/^\/+|\/+$/g, "").split("/")[0];
  const activePage = segment === "" || segment === "index.html" || segment === "index"
    ? "notes"
    : segment === "note" || segment === "editor"
      ? "notes"
      : segment;

  useEffect(() => {
    document.querySelectorAll<HTMLAnchorElement>(".drawer__nav-item").forEach((item) => {
      const active = item.dataset.page === activePage;
      item.classList.toggle("is-active", active);
      if (active) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
    });
  }, [activePage, pathname, drawerOpen]);

  useEffect(() => {
    setQuote(QUOTE_FALLBACKS[locale][0]);
  }, [locale]);

  const loadQuote = useCallback(async () => {
    if (locale !== "zh") {
      setQuote(quotes[Math.floor(Math.random() * quotes.length)]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 3500);
      const response = await fetch("https://v1.hitokoto.cn/?encode=json&max_length=38&c=d&c=i", {
        signal: controller.signal,
      });
      window.clearTimeout(timer);
      if (!response.ok) throw new Error("request failed");
      const data = (await response.json()) as { hitokoto?: string; from?: string };
      if (data.hitokoto) {
        setQuote({
          text: data.hitokoto,
          source: data.from ? `— ${data.from}` : "— 一言",
        });
      } else {
        throw new Error("empty quote");
      }
    } catch {
      setQuote(quotes[Math.floor(Math.random() * quotes.length)]);
    } finally {
      setLoading(false);
    }
  }, [locale, quotes]);

  const refreshQuote = () => {
    const currentIndex = quotes.findIndex((item) => item.text === quote.text);
    const next = quotes[(currentIndex + 1 + quotes.length) % quotes.length];
    setQuote(next);
    void loadQuote();
  };

  useEffect(() => {
    if (drawerOpen) void loadQuote();
  }, [drawerOpen, loadQuote]);

  const syncPending = new Date(state.sync.lastSync).getTime() < Date.now() - 60 * 60 * 1000;
  const signature = state.settings.signature && state.settings.signature !== DEFAULT_SIGNATURE
    ? state.settings.signature
    : t(DEFAULT_SIGNATURE);

  return (
    <aside
      className={`drawer${drawerOpen ? " is-open" : ""}`}
      aria-hidden={!drawerOpen}
      aria-label={t("侧滑栏")}
      data-theme={state.settings.theme}
      data-preset={state.settings.themePreset}
    >
      <div className="drawer__scrim" onClick={() => setDrawerOpen(false)} />
      <div className="drawer__panel">
        <div
          className="drawer__art"
          aria-hidden="true"
          style={images.drawer ? { backgroundImage: `url("${images.drawer}")` } : { display: "none" }}
        />
        <div className="drawer__veil" aria-hidden="true" />
        <div className="drawer__glow drawer__glow--a" aria-hidden="true" />
        <div className="drawer__glow drawer__glow--b" aria-hidden="true" />

        <div className="drawer__top">
          <p className="drawer__eyebrow">MOE NOTE · MENU</p>
          <button className="drawer__close" type="button" onClick={() => setDrawerOpen(false)} aria-label={t("关闭侧滑栏")}>
            <Icon name="x" className="icon--sm" />
          </button>
        </div>

        <Link className="drawer__profile" href="/settings" onClick={() => setDrawerOpen(false)}>
          <span className="drawer__avatar-ring">
            <img className="drawer__avatar" src={state.settings.avatar} alt={`${state.settings.name} ${t("头像")}`} />
          </span>
          <span className="drawer__identity">
            <strong className="drawer__name">{state.settings.name}</strong>
            <span className="drawer__handle">{signature}</span>
          </span>
          <span className="drawer__edit" aria-hidden="true"><Icon name="edit" className="icon--sm" /></span>
        </Link>

        <div className="drawer__quote">
          <div className="drawer__quote-head">
            <span className="drawer__quote-label">
              <Icon name="sparkles" className="icon--xs" />
              <span>{t("今日一言")}</span>
            </span>
            <button className={`drawer__quote-refresh${loading ? " is-loading" : ""}`} type="button" onClick={refreshQuote} aria-label={t("换一句")} disabled={loading}>
              <Icon name="refresh" className="icon--sm" />
            </button>
          </div>
          <p className="drawer__quote-text">{quote.text}</p>
          <p className="drawer__quote-source">{quote.source.startsWith("—") ? quote.source : `— ${quote.source}`}</p>
        </div>

        <nav className="drawer__nav" aria-label={t("主导航")}>
          {NAV.map((item) => (
            <Link
              className={`drawer__nav-item${activePage === item.page ? " is-active" : ""}`}
              href={item.href}
              data-page={item.page}
              key={item.href}
              onClick={() => setDrawerOpen(false)}
            >
              <span className="drawer__nav-icon"><Icon name={item.icon} /></span>
              <span className="drawer__nav-label">{item.page === "sync" && standalone ? t("同步") : t(item.label)}</span>
              {item.page === "sync" ? (
                <span className="drawer__nav-badge">{t(syncPending ? "待同步" : "已同步")}</span>
              ) : (
                <span className="drawer__nav-marker" aria-hidden="true" />
              )}
            </Link>
          ))}
        </nav>

        <div className="drawer__foot">
          <div className="drawer__mascot" aria-hidden="true">
            <svg viewBox="0 0 64 64" width="44" height="44" fill="none">
              <path d="M15 27c0-11 7-18 17-18s17 7 17 18v10c0 9-7 15-17 15s-17-6-17-15Z" fill="rgba(255,255,255,.48)" stroke="currentColor" strokeWidth="1.5" />
              <path d="M17 18 14 7l11 5M47 18l3-11-11 5" fill="rgba(255,255,255,.36)" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
              <path d="M25 31c1.4 1.5 2.9 1.5 4.3 0M35 31c1.4 1.5 2.9 1.5 4.3 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              <path d="M29 37c1.8 1.4 3.6 1.4 5.4 0" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              <circle cx="22" cy="35" r="2.4" fill="currentColor" opacity=".2" />
              <circle cx="42" cy="35" r="2.4" fill="currentColor" opacity=".2" />
            </svg>
          </div>
          <p className="drawer__motto">{t("愿每次记录，都被温柔收藏。")}</p>
          <p className="drawer__version">v1.4.9 · 2026 · made with ♥</p>
        </div>
      </div>
    </aside>
  );
}
