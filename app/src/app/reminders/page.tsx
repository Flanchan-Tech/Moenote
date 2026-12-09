"use client";

import React, { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { Icon } from "@/components/Icon";
import { formatShortDate, formatTime, formatDateTimeLocal } from "@/lib/utils";
import type { Reminder } from "@/lib/types";

const COLORS = [
  { id: "rose", color: "#d95484" },
  { id: "sky", color: "#669fce" },
  { id: "yuzu", color: "#c98228" },
  { id: "matcha", color: "#6c9a77" },
  { id: "lavender", color: "#8370c5" },
  { id: "peach", color: "#d99a72" },
  { id: "mint", color: "#4f9e92" },
  { id: "sand", color: "#aa8b62" },
];

function dueLabel(time: string) {
  const date = new Date(time);
  const today = new Date();
  const sameDay = date.toDateString() === today.toDateString();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const isTomorrow = date.toDateString() === tomorrow.toDateString();
  const label = sameDay ? "今天" : isTomorrow ? "明天" : formatShortDate(time);
  return `${label} ${formatTime(time)}`;
}

export default function RemindersPage() {
  const { state, addReminder, updateReminder, deleteReminder, toggleMuted, toast } = useStore();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Reminder | null>(null);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [time, setTime] = useState("");
  const [muted, setMuted] = useState(false);
  const [color, setColor] = useState("rose");

  const mutedCount = useMemo(() => state.reminders.filter((reminder) => reminder.muted).length, [state.reminders]);

  const openDialog = (reminder?: Reminder) => {
    setEditing(reminder || null);
    setTitle(reminder?.title || "");
    setContent(reminder?.content || "");
    setTime(formatDateTimeLocal(reminder?.time || new Date().toISOString()));
    setMuted(reminder?.muted || false);
    setColor(reminder?.color || COLORS[state.reminders.length % COLORS.length].id);
    setDialogOpen(true);
  };

  const save = () => {
    if (!title.trim()) {
      toast("给提醒起个标题吧", "danger");
      return;
    }
    const payload = {
      title: title.trim().slice(0, 30),
      content: content.trim().slice(0, 140),
      time: new Date(time || Date.now()).toISOString(),
      muted,
      color,
    };
    if (editing) {
      updateReminder(editing.id, payload);
      toast("提醒已更新", "success");
    } else {
      addReminder(payload);
      toast("提醒已创建", "success");
    }
    setDialogOpen(false);
  };

  return (
    <>
      <main className="app-main">
        <div className="reminders-head">
          <div className="page-head">
            <p className="page-kicker">LITTLE NUDGES</p>
            <h1 className="page-title">提醒事项</h1>
            <p className="page-sub">像便签一样贴在眼前，重要的小事就不会溜走。</p>
          </div>
          <button className="favorites-add" type="button" onClick={() => openDialog()} aria-label="新建提醒">
            <Icon name="plus" />
          </button>
        </div>

        <div className="section-head">
          <h2 className="section-title">提醒事项</h2>
          <span className="section-note reminder-summary">
            <span className="reminder-summary__dot" />
            <span>{state.reminders.length} 条提醒 · {mutedCount} 条静音</span>
          </span>
        </div>

        <div className="sticky-grid">
          {state.reminders.map((reminder) => (
            <article className={`sticky${reminder.muted ? " is-muted" : ""}`} data-color={reminder.color} key={reminder.id}>
              <div className="sticky__top">
                <span className="sticky__time"><Icon name="clock" />{dueLabel(reminder.time)}</span>
                <span className="sticky__state" aria-hidden="true" />
              </div>
              <h2 className="sticky__title">{reminder.title}</h2>
              <p className="sticky__text">{reminder.content}</p>
              <div className="sticky__foot">
                <span className="sticky__date">{reminder.muted ? "静音中" : "提醒中"}</span>
                <button className="sticky__btn sticky__btn--edit" type="button" onClick={() => openDialog(reminder)} aria-label="编辑">
                  <Icon name="edit" className="icon--sm" />
                </button>
                <button className="sticky__btn sticky__btn--bell" type="button" onClick={() => toggleMuted(reminder.id)} aria-pressed={!reminder.muted} aria-label={reminder.muted ? "开启提醒" : "静音提醒"}>
                  <Icon name={reminder.muted ? "bell-off" : "bell"} className="icon--sm" />
                </button>
              </div>
            </article>
          ))}
        </div>
      </main>

      <div className={`dialog-layer${dialogOpen ? " is-open" : ""}`} aria-hidden={!dialogOpen}>
        <div className="dialog-scrim" onClick={() => setDialogOpen(false)} />
        <section className="dialog" role="dialog" aria-modal="true" aria-labelledby="reminder-dialog-title">
          <div className="dialog__head">
            <div>
              <h2 className="dialog__title" id="reminder-dialog-title">{editing ? "编辑提醒" : "新建提醒"}</h2>
              <p className="dialog__sub">补充一点细节…</p>
            </div>
            <button className="dialog__close" type="button" onClick={() => setDialogOpen(false)} aria-label="关闭"><Icon name="x" className="icon--sm" /></button>
          </div>
          <div className="field">
            <label htmlFor="reminder-title">提醒标题</label>
            <input className="input" id="reminder-title" type="text" maxLength={30} placeholder="要提醒什么？" autoComplete="off" value={title} onChange={(event) => setTitle(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="reminder-text">提醒内容</label>
            <textarea className="textarea" id="reminder-text" maxLength={140} placeholder="补充一点细节…" value={content} onChange={(event) => setContent(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="reminder-time">提醒时间</label>
            <input className="input" id="reminder-time" type="datetime-local" value={time} onChange={(event) => setTime(event.target.value)} />
          </div>
          <div className="reminder-dialog__mute">
            <span className="reminder-dialog__mute-label">
              <strong>静音提醒</strong>
              <small>静音仅影响列表标记；当前版本暂未接入系统通知</small>
            </span>
            <label className="switch">
              <input type="checkbox" checked={muted} onChange={(event) => setMuted(event.target.checked)} />
              <span className="switch__track" />
            </label>
          </div>
          <div className="field">
            <span className="field-label">便签颜色</span>
            <div className="color-presets">
              {COLORS.map((item) => (
                <button className="color-swatch" type="button" key={item.id} style={{ "--swatch": item.color } as React.CSSProperties} aria-pressed={color === item.id} aria-label={item.id} onClick={() => setColor(item.id)}>
                  <span />
                </button>
              ))}
            </div>
          </div>
          <div className="dialog__actions">
            {editing ? (
              <button className="btn btn-danger" type="button" onClick={() => {
                deleteReminder(editing.id);
                setDialogOpen(false);
                toast("提醒已删除", "success");
              }}><Icon name="trash" /><span>删除</span></button>
            ) : null}
            <button className="btn btn-ghost" type="button" onClick={() => setDialogOpen(false)}>取消</button>
            <button className="btn btn-primary" type="button" onClick={save}><Icon name="check" /><span>保存</span></button>
          </div>
        </section>
      </div>
    </>
  );
}
