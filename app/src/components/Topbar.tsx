"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { Icon } from "./Icon";
import { formatShortDate, wordCount } from "@/lib/utils";

function Statusbar() {
  const [time, setTime] = useState("9:41");
  useEffect(() => {
    const update = () => {
      const now = new Date();
      setTime(`${now.getHours()}:${String(now.getMinutes()).padStart(2, "0")}`);
    };
    update();
    const timer = window.setInterval(update, 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div className="statusbar" aria-hidden="true">
      <span className="statusbar__time">{time}</span>
      <span className="statusbar__signals">
        <span className="statusbar__bars"><i /><i /><i /><i /></span>
        <svg className="statusbar__wifi" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M3 9a14 14 0 0 1 18 0M6 12.5a9.5 9.5 0 0 1 12 0M9 16a5 5 0 0 1 6 0" />
          <circle cx="12" cy="19.3" r="1.1" fill="currentColor" stroke="none" />
        </svg>
        <span className="statusbar__battery"><i /></span>
      </span>
    </div>
  );
}

function Overview() {
  const { state, overviewOpen, setOverviewOpen } = useStore();
  const stats = useMemo(() => {
    const words = state.notes.reduce((sum, note) => sum + wordCount(note.content), 0);
    const startedAt = new Date(state.settings.firstUse).getTime();
    const days = Number.isFinite(startedAt)
      ? Math.max(1, Math.floor((Date.now() - startedAt) / 86_400_000) + 1)
      : 1;
    return {
      words,
      collections: state.collections.length,
      reminders: state.reminders.length,
      days,
    };
  }, [state.notes, state.collections.length, state.reminders.length, state.settings.firstUse]);

  return (
    <div className={`overview-layer${overviewOpen ? " is-open" : ""}`} aria-hidden={!overviewOpen}>
      <div className="overview-scrim" onClick={() => setOverviewOpen(false)} />
      <section className="overview-card" role="dialog" aria-modal="true" aria-labelledby="overview-title">
        <div className="overview-card__glow" aria-hidden="true" />
        <div className="overview-card__head">
          <div className="overview-card__badge" aria-hidden="true">
            <Icon name="sparkles" />
          </div>
          <div className="overview-card__heading">
            <p className="overview-card__eyebrow">MOE NOTE · LITTLE ARCHIVE</p>
            <h2 className="overview-card__title" id="overview-title">在萌记的足迹</h2>
            <p className="overview-card__sub">每一次记录，都算数。</p>
          </div>
        </div>
        <div className="overview-stats">
          <div className="overview-stat">
            <span className="overview-stat__icon"><Icon name="notes" /></span>
            <p className="overview-stat__label">笔记总字数</p>
            <p className="overview-stat__value"><span>{stats.words.toLocaleString("zh-CN")}</span><small>字</small></p>
          </div>
          <div className="overview-stat">
            <span className="overview-stat__icon"><Icon name="star" /></span>
            <p className="overview-stat__label">收藏夹</p>
            <p className="overview-stat__value"><span>{stats.collections}</span><small>个</small></p>
          </div>
          <div className="overview-stat">
            <span className="overview-stat__icon"><Icon name="bell" /></span>
            <p className="overview-stat__label">提醒事项</p>
            <p className="overview-stat__value"><span>{stats.reminders}</span><small>条</small></p>
          </div>
          <div className="overview-stat">
            <span className="overview-stat__icon"><Icon name="calendar" /></span>
            <p className="overview-stat__label">使用天数</p>
            <p className="overview-stat__value"><span>{stats.days}</span><small>天</small></p>
          </div>
        </div>
        <div className="overview-card__foot">
          <span className="overview-card__line" />
          <span>从 {formatShortDate(state.settings.firstUse)} 开始 · 第 {stats.days} 天</span>
        </div>
        <button className="btn btn-primary btn-block overview-card__btn" type="button" onClick={() => setOverviewOpen(false)}>
          <Icon name="check" />
          <span>继续记录</span>
        </button>
      </section>
    </div>
  );
}

export function Topbar() {
  const { state, setDrawerOpen, setOverviewOpen } = useStore();
  return (
    <div className="app-topbar">
      <Statusbar />
      <header className="topbar">
        <button className="avatar-btn" type="button" onClick={() => setDrawerOpen(true)} aria-label="打开侧滑栏">
          <span className="avatar-btn__ring">
            <img className="avatar-btn__img" src={state.settings.avatar} alt={`${state.settings.name}的头像`} />
          </span>
          <span className="avatar-btn__status" aria-hidden="true" />
        </button>
        <div className="brand">
          <div className="brand__line">
            <span className="brand__cn">萌记</span>
            <span className="brand__en">Moenote</span>
          </div>
          <p className="brand__sub">もえのーと · 小さな日常を、そっと。</p>
        </div>
        <button className="overview-btn" type="button" onClick={() => setOverviewOpen(true)} aria-label="查看总览">
          <Icon name="sparkles" />
          <span className="overview-btn__spark" aria-hidden="true" />
        </button>
      </header>
      <Overview />
    </div>
  );
}
