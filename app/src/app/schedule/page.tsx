"use client";

import React, { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { Icon } from "@/components/Icon";
import { useWeather } from "@/lib/useWeather";
import { useI18n } from "@/lib/useI18n";
import type { ScheduleItem, SchedulePeriod } from "@/lib/types";

const PERIODS: { id: SchedulePeriod; key: string; time: string }[] = [
  { id: "morning", key: "早晨", time: "06:00" },
  { id: "afternoon", key: "上午", time: "09:00" },
  { id: "evening", key: "下午", time: "14:00" },
  { id: "night", key: "晚上", time: "19:00" },
];

function startOfWeek(date: Date) {
  const d = new Date(date);
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  d.setHours(0, 0, 0, 0);
  return d;
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export default function SchedulePage() {
  const { state, addSchedule, updateSchedule, deleteSchedule, toggleRepeat, toast } = useStore();
  const { t, tag, shortDate } = useI18n();
  const [viewDate, setViewDate] = useState(() => new Date());
  const [selectedDay, setSelectedDay] = useState(() => (new Date().getDay() + 6) % 7);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ScheduleItem | null>(null);
  const [period, setPeriod] = useState<SchedulePeriod>("morning");
  const [text, setText] = useState("");
  const [repeat, setRepeat] = useState(false);

  const start = useMemo(() => startOfWeek(new Date()), []);
  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => {
      const day = new Date(start);
      day.setDate(start.getDate() + i);
      return day;
    }),
    [start]
  );

  const calendarCells = useMemo(() => {
    const first = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const gridStart = new Date(first);
    gridStart.setDate(first.getDate() - offset);
    return Array.from({ length: 42 }, (_, i) => {
      const date = new Date(gridStart);
      date.setDate(gridStart.getDate() + i);
      return date;
    });
  }, [viewDate]);

  const today = new Date();
  const monthLabel = new Intl.DateTimeFormat(tag, { year: "numeric", month: "long" }).format(viewDate);
  const weekMeta = `${shortDate(weekDays[0].toISOString())} — ${shortDate(weekDays[6].toISOString())}`;
  const city = state.settings.city || "东京";
  const weather = useWeather(city, state.settings.weatherProvider, state.settings.weatherApiKey);
  const displayTemp = (value?: number) => typeof value === "number"
    ? `${Math.round(state.settings.tempUnit === "f" ? value * 9 / 5 + 32 : value)}°`
    : "—";
  const temp = displayTemp(weather.data?.tempC);
  const weatherText = t(weather.data?.description
    || (weather.loading ? "获取中…" : weather.error ? "天气暂不可用" : "—"));
  const weatherDetail = t(weather.data
    ? "实时天气 · 需要联网"
    : weather.loading ? "正在获取天气…" : "天气暂不可用");
  const tomorrow = weather.data?.tomorrow;
  const tomorrowText = tomorrow?.description
    ? t(tomorrow.description)
    : t(weather.loading ? "获取中…" : "暂无预报");
  const tomorrowMax = displayTemp(tomorrow?.maxC);
  const tomorrowMin = displayTemp(tomorrow?.minC);

  const openDialog = (item: ScheduleItem | null, selectedPeriod: SchedulePeriod) => {
    setEditing(item);
    setPeriod(item?.period || selectedPeriod);
    setText(item?.text || "");
    setRepeat(item?.repeat || false);
    setDialogOpen(true);
  };

  const save = () => {
    if (!text.trim()) {
      toast("写一点这段时间的安排吧", "danger");
      return;
    }
    if (editing) {
      updateSchedule(editing.id, { text: text.trim().slice(0, 120), repeat });
      toast("日程已更新", "success");
    } else {
      addSchedule({ day: selectedDay, period, text: text.trim().slice(0, 120), repeat });
      toast("日程已添加", "success");
    }
    setDialogOpen(false);
  };

  return (
    <>
      <main className="app-main">
        <div className="page-head">
          <p className="page-kicker">WEEKLY RHYTHM</p>
          <h1 className="page-title">{t("日程表")}</h1>
          <p className="page-sub">{t("把一周轻轻排好，给喜欢的事留一点空。")}</p>
        </div>

        <div className="schedule-stack">
          <section className="schedule-card">
            <div className="schedule-card__head">
              <div>
                <p className="card-kicker">THIS MONTH</p>
                <h2 className="card-title">{t("本月日历")}</h2>
              </div>
              <div className="calendar-nav">
                <button className="calendar-nav__btn" type="button" aria-label="上个月" onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1))}><Icon name="chevron-left" /></button>
                <span className="calendar-nav__label">{monthLabel}</span>
                <button className="calendar-nav__btn" type="button" aria-label="下个月" onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1))}><Icon name="chevron-right" /></button>
              </div>
            </div>
            <div className="calendar-weekdays">
              {["周一", "周二", "周三", "周四", "周五", "周六", "周日"].map((day) => <span key={day}>{t(day)}</span>)}
            </div>
            <div className="calendar-grid">
              {calendarCells.map((date) => {
                const outside = date.getMonth() !== viewDate.getMonth();
                const weekend = date.getDay() === 0 || date.getDay() === 6;
                const isToday = sameDay(date, today);
                const weekday = (date.getDay() + 6) % 7;
                const hasSchedule = state.schedule.some((item) => item.day === weekday);
                return (
                  <div className={`calendar-day${outside ? " is-outside" : ""}${weekend ? " is-weekend" : ""}${isToday ? " is-today" : ""}${hasSchedule && !outside ? " has-reminder" : ""}`} key={date.toISOString()}>
                    {date.getDate()}
                  </div>
                );
              })}
            </div>
          </section>

          <section className="schedule-card">
            <div className="schedule-card__head">
              <div>
                <p className="card-kicker">THIS WEEK</p>
                <h2 className="card-title">{t("本周日程")}</h2>
              </div>
              <span className="schedule-week-meta">{weekMeta}</span>
            </div>
            <div className="week-strip">
              {weekDays.map((day, index) => {
                const isToday = sameDay(day, today);
                const active = selectedDay === index;
                return (
                  <button className={`week-day${isToday ? " is-today" : ""}${active ? " is-active" : ""}`} type="button" key={day.toISOString()} onClick={() => setSelectedDay(index)}>
                    <span className="week-day__name">{new Intl.DateTimeFormat(tag, { weekday: "short" }).format(day)}</span>
                    <span className="week-day__date">{day.getDate()}</span>
                  </button>
                );
              })}
            </div>
            <div className="timetable">
              {PERIODS.map((item) => {
                const slot = state.schedule.find((schedule) => schedule.day === selectedDay && schedule.period === item.id);
                return (
                  <div className="slot" key={item.id}>
                    <div className="slot__rail">
                      <span className="slot__period">{t(item.key)}</span>
                      <span className="slot__time">{item.time}</span>
                    </div>
                    <button className="slot__body" type="button" onClick={() => openDialog(slot || null, item.id)} aria-label={`编辑${item.key}`}>
                      <span className={`slot__text${slot?.text ? "" : " is-empty"}`}>{slot?.text || t("这段时间想做什么？")}</span>
                      {slot?.repeat ? <span className="repeat-badge"><Icon name="refresh" />{t("每周")}</span> : null}
                    </button>
                    <button className="slot__repeat" type="button" aria-pressed={Boolean(slot?.repeat)} aria-label="每周循环" onClick={() => slot && toggleRepeat(slot.id)} disabled={!slot}>
                      <Icon name="refresh" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="schedule-card weather-card">
            <div className="weather-card__sun" aria-hidden="true" />
            <div className="schedule-card__head">
              <div>
                <p className="card-kicker">WEATHER</p>
                <h2 className="card-title">{t("天气")}</h2>
              </div>
              <span className="schedule-week-meta">{city}</span>
            </div>
            <div className="weather-now">
              <span className="weather-now__icon"><Icon name={weather.data?.icon || "cloud-sun"} /></span>
              <div className="weather-now__info">
                <p className="weather-now__city">{t("今日 · {text}", { text: weatherText })}</p>
                <div className="weather-now__temp"><strong>{temp}</strong></div>
                <p className="weather-now__detail">{weatherDetail}</p>
              </div>
            </div>
            <div className={`weather-tomorrow${tomorrow ? "" : " is-empty"}`} aria-label={t("明日天气")}>
              <span className="weather-tomorrow__icon"><Icon name={tomorrow?.icon || "cloud-sun"} /></span>
              <span className="weather-tomorrow__text">
                <strong>{t("明日")}</strong>
                <span>{tomorrowText}</span>
              </span>
              <span className="weather-tomorrow__temp">
                {tomorrowMax} <small>/ {tomorrowMin}</small>
              </span>
            </div>
          </section>
        </div>
      </main>

      <div className={`dialog-layer${dialogOpen ? " is-open" : ""}`} aria-hidden={!dialogOpen}>
        <div className="dialog-scrim" onClick={() => setDialogOpen(false)} />
        <section className="dialog" role="dialog" aria-modal="true" aria-labelledby="schedule-dialog-title">
          <div className="dialog__head">
            <div>
              <h2 className="dialog__title" id="schedule-dialog-title">{editing ? "编辑日程" : "添加日程"}</h2>
              <p className="dialog__sub">这段时间想做什么？</p>
            </div>
            <button className="dialog__close" type="button" onClick={() => setDialogOpen(false)} aria-label={t("关闭")}><Icon name="x" className="icon--sm" /></button>
          </div>
          <div className="field">
            <label htmlFor="schedule-text">{t("这段时间想做什么？")}</label>
            <textarea className="textarea" id="schedule-text" maxLength={120} placeholder={t("写下这一段时间的安排…")} value={text} onChange={(event) => setText(event.target.value)} />
          </div>
          <div className="schedule-dialog__repeat">
            <span>{t("循环到每一周")}</span>
            <label className="switch">
              <input type="checkbox" checked={repeat} onChange={(event) => setRepeat(event.target.checked)} />
              <span className="switch__track" />
            </label>
          </div>
          <div className="dialog__actions">
            {editing ? (
              <button className="btn btn-danger" type="button" onClick={() => { deleteSchedule(editing.id); setDialogOpen(false); toast("日程已删除", "success"); }}>
                <Icon name="trash" /><span>{t("删除")}</span>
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
