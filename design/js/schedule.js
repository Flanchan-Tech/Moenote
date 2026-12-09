/* ============================================================
   萌记 Moenote · schedule + weather
   ============================================================ */
(function () {
  'use strict';

  const M = window.Moe;
  const $ = (sel) => document.querySelector(sel);
  const locale = () => (M.state.settings.locale === 'en' ? 'en-US' : 'zh-CN');

  const PERIODS = [
    { id: 'morning', key: 'morning', time: '06:00' },
    { id: 'afternoon', key: 'afternoon', time: '09:00' },
    { id: 'evening', key: 'evening', time: '13:00' },
    { id: 'night', key: 'night', time: '19:00' }
  ];

  const now = new Date();
  let viewDate = new Date(now.getFullYear(), now.getMonth(), 1);
  let editingId = null;

  function sameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }

  function startOfWeek(date) {
    const copy = new Date(date);
    const offset = (copy.getDay() + 6) % 7;
    copy.setDate(copy.getDate() - offset);
    copy.setHours(0, 0, 0, 0);
    return copy;
  }

  function hasReminder(date) {
    return M.state.reminders.some((reminder) => {
      const d = new Date(reminder.time);
      return sameDay(d, date);
    });
  }

  function renderCalendar() {
    const label = $('#calendar-label');
    const weekdays = $('#calendar-weekdays');
    const grid = $('#calendar-grid');
    if (!label || !weekdays || !grid) return;

    label.textContent = new Intl.DateTimeFormat(locale(), { year: 'numeric', month: 'long' }).format(viewDate);

    const weekStart = startOfWeek(new Date());
    weekdays.innerHTML = Array.from({ length: 7 }, (_, i) => {
      const day = new Date(weekStart);
      day.setDate(weekStart.getDate() + i);
      return `<span>${new Intl.DateTimeFormat(locale(), { weekday: 'short' }).format(day)}</span>`;
    }).join('');

    const first = new Date(viewDate.getFullYear(), viewDate.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const gridStart = new Date(first);
    gridStart.setDate(first.getDate() - offset);
    const today = new Date();

    let cells = '';
    for (let i = 0; i < 42; i += 1) {
      const date = new Date(gridStart);
      date.setDate(gridStart.getDate() + i);
      const outside = date.getMonth() !== viewDate.getMonth();
      const weekend = i % 7 >= 5;
      const isToday = sameDay(date, today);
      const classes = [
        'calendar-day',
        outside ? 'is-outside' : '',
        weekend ? 'is-weekend' : '',
        isToday ? 'is-today' : '',
        !outside && hasReminder(date) ? 'has-reminder' : ''
      ].filter(Boolean).join(' ');
      cells += `<div class="${classes}" aria-label="${M.formatFullDate(date.toISOString())}">${date.getDate()}</div>`;
    }
    grid.innerHTML = cells;
  }

  function renderWeek() {
    const strip = $('#week-strip');
    const meta = $('#week-meta');
    if (!strip) return;
    const start = startOfWeek(new Date());
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    if (meta) meta.textContent = M.formatShortDate(start.toISOString()) + ' — ' + M.formatShortDate(end.toISOString());
    const today = new Date();
    strip.innerHTML = Array.from({ length: 7 }, (_, i) => {
      const day = new Date(start);
      day.setDate(start.getDate() + i);
      const isToday = sameDay(day, today);
      const name = new Intl.DateTimeFormat(locale(), { weekday: 'short' }).format(day);
      return `
        <div class="week-day ${isToday ? 'is-today is-active' : ''}">
          <span class="week-day__name">${name}</span>
          <span class="week-day__date">${day.getDate()}</span>
        </div>`;
    }).join('');
  }

  function renderSlots() {
    const table = $('#timetable');
    if (!table) return;
    table.innerHTML = PERIODS.map((period) => {
      const slot = M.state.schedule.find((s) => s.period === period.id) || {
        id: period.id,
        period: period.id,
        text: '',
        repeat: false
      };
      return `
        <div class="slot">
          <div class="slot__rail">
            <span class="slot__period">${M.escapeHtml(M.t(period.key))}</span>
            <span class="slot__time">${period.time}</span>
          </div>
          <button class="slot__body" type="button" data-edit="${slot.id}" aria-label="${M.escapeHtml(M.t('edit'))} ${M.escapeHtml(M.t(period.key))}">
            <span class="slot__text ${slot.text ? '' : 'is-empty'}">${M.escapeHtml(slot.text || M.t('scheduleContent'))}</span>
            ${slot.repeat ? `<span class="repeat-badge">${M.icon('refresh')}${M.escapeHtml(M.t('repeatWeekly'))}</span>` : ''}
          </button>
          <button class="slot__repeat" type="button" data-repeat="${slot.id}" aria-pressed="${slot.repeat ? 'true' : 'false'}" aria-label="${M.escapeHtml(M.t('repeatOn'))}">
            ${M.icon('refresh')}
          </button>
        </div>`;
    }).join('');
  }

  function renderWeather() {
    const w = M.getWeather(M.state.settings.city);
    const cityKey = 'city' + M.state.settings.city.charAt(0).toUpperCase() + M.state.settings.city.slice(1);
    const city = $('#weather-city');
    if (city) city.textContent = M.t(cityKey);
    const nowIcon = $('#weather-now-icon use');
    if (nowIcon) nowIcon.setAttribute('href', 'icons.svg#' + w.now.icon);
    const nowLabel = $('#weather-now-label');
    if (nowLabel) nowLabel.textContent = M.t('weatherNow') + ' · ' + M.t(w.now.condition);
    const temp = $('#weather-now-temp');
    if (temp) temp.textContent = M.formatTemp(w.now.high);
    const range = $('#weather-now-range');
    if (range) range.textContent = `${M.t('high')} ${M.formatTemp(w.now.high)} / ${M.t('low')} ${M.formatTemp(w.now.low)}`;
    const detail = $('#weather-now-detail');
    if (detail) detail.textContent = M.t('weatherDetail');
    const tomorrowIcon = $('#weather-tomorrow-icon use');
    if (tomorrowIcon) tomorrowIcon.setAttribute('href', 'icons.svg#' + w.tomorrow.icon);
    const tomorrowLabel = $('#weather-tomorrow-label');
    if (tomorrowLabel) tomorrowLabel.textContent = M.t(w.tomorrow.condition);
    const tomorrowTemp = $('#weather-tomorrow-temp');
    if (tomorrowTemp) {
      tomorrowTemp.innerHTML = `${M.formatTemp(w.tomorrow.high)} <small>/ ${M.formatTemp(w.tomorrow.low)}</small>`;
    }
  }

  function openDialog(slot) {
    const layer = $('#schedule-dialog');
    if (!layer) return;
    editingId = slot.id;
    const text = $('#schedule-text');
    const repeat = $('#schedule-repeat');
    if (text) text.value = slot.text;
    if (repeat) repeat.checked = !!slot.repeat;
    layer.classList.add('is-open');
    layer.setAttribute('aria-hidden', 'false');
    M.lockScroll();
    layer.dataset.locked = '1';
    window.setTimeout(() => text && text.focus(), 300);
  }

  function closeDialog() {
    const layer = $('#schedule-dialog');
    if (!layer) return;
    layer.classList.remove('is-open');
    layer.setAttribute('aria-hidden', 'true');
    if (layer.dataset.locked === '1') {
      M.unlockScroll();
      layer.dataset.locked = '0';
    }
    editingId = null;
  }

  function saveSlot() {
    const slot = M.state.schedule.find((s) => s.id === editingId);
    if (!slot) return;
    const text = $('#schedule-text');
    const repeat = $('#schedule-repeat');
    if (text) slot.text = text.value.trim();
    if (repeat) slot.repeat = repeat.checked;
    M.save();
    renderSlots();
    closeDialog();
    M.toast(M.t('slotSaved'));
  }

  function bind() {
    renderCalendar();
    renderWeek();
    renderSlots();
    renderWeather();

    const prev = $('#calendar-prev');
    const next = $('#calendar-next');
    if (prev) {
      prev.addEventListener('click', () => {
        viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1);
        renderCalendar();
      });
    }
    if (next) {
      next.addEventListener('click', () => {
        viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1);
        renderCalendar();
      });
    }

    const table = $('#timetable');
    if (table) {
      table.addEventListener('click', (event) => {
        const edit = event.target.closest('[data-edit]');
        if (edit) {
          const slot = M.state.schedule.find((s) => s.id === edit.dataset.edit);
          if (slot) openDialog(slot);
          return;
        }
        const repeat = event.target.closest('[data-repeat]');
        if (repeat) {
          const slot = M.state.schedule.find((s) => s.id === repeat.dataset.repeat);
          if (slot) {
            slot.repeat = !slot.repeat;
            M.save();
            renderSlots();
            M.toast(M.t(slot.repeat ? 'repeatOn' : 'repeatOff'));
          }
        }
      });
    }

    const save = $('#save-schedule');
    if (save) save.addEventListener('click', saveSlot);
    document.querySelectorAll('[data-schedule-close]').forEach((el) => el.addEventListener('click', closeDialog));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeDialog();
    });
    document.addEventListener('moenote:settings', (event) => {
      if (!event.detail || ['city', 'tempUnit', 'locale'].includes(event.detail.key)) renderWeather();
    });

    if (new URLSearchParams(window.location.search).get('panel') === 'edit' && M.state.schedule[0]) {
      window.setTimeout(() => openDialog(M.state.schedule[0]), 260);
    }
  }

  document.addEventListener('DOMContentLoaded', bind);
})();
