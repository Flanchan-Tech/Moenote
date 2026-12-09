/* ============================================================
   萌记 Moenote · reminders
   ============================================================ */
(function () {
  'use strict';

  const M = window.Moe;
  const $ = (sel) => document.querySelector(sel);
  const notified = new Set();
  let editingId = null;

  function dueLabel(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const target = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const diff = Math.round((target - today) / 86400000);
    const time = M.formatTime(iso);
    if (diff === 0) return M.t('today') + ' ' + time;
    if (diff === 1) return M.t('tomorrow') + ' ' + time;
    return M.formatShortDate(iso) + ' ' + time;
  }

  function stickyCard(reminder) {
    return `
      <article class="sticky ${reminder.muted ? 'is-muted' : ''}" data-color="${reminder.color}" data-id="${reminder.id}">
        <div class="sticky__top">
          <span class="sticky__time">${M.icon('clock')}${M.escapeHtml(dueLabel(reminder.time))}</span>
          <span class="sticky__state" aria-hidden="true"></span>
        </div>
        <h2 class="sticky__title">${M.escapeHtml(reminder.title)}</h2>
        <p class="sticky__text">${M.escapeHtml(reminder.content)}</p>
        <div class="sticky__foot">
          <span class="sticky__date">${reminder.muted ? M.escapeHtml(M.t('muteOnShort')) : M.escapeHtml(M.t('notifyOnShort'))}</span>
          <button class="sticky__btn sticky__btn--edit" type="button" data-edit="${reminder.id}" aria-label="${M.escapeHtml(M.t('edit'))}">
            ${M.icon('edit')}
          </button>
          <button class="sticky__btn sticky__btn--bell" type="button" data-bell="${reminder.id}" aria-pressed="${reminder.muted ? 'false' : 'true'}" aria-label="${M.escapeHtml(reminder.muted ? M.t('muteOn') : M.t('muteOff'))}">
            ${M.icon(reminder.muted ? 'bell-off' : 'bell')}
          </button>
        </div>
      </article>`;
  }

  function render() {
    const grid = $('#sticky-grid');
    if (!grid) return;
    grid.innerHTML = M.state.reminders.map(stickyCard).join('');
    const muted = M.state.reminders.filter((r) => r.muted).length;
    const summary = $('#reminder-summary');
    if (summary) summary.textContent = M.t('reminderSummary', { n: M.state.reminders.length, m: muted });
  }

  function toLocalInput(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
  }

  function openDialog(reminder) {
    const layer = $('#reminder-dialog');
    if (!layer) return;
    editingId = reminder.id;
    const title = $('#reminder-title');
    const text = $('#reminder-text');
    const time = $('#reminder-time');
    const muted = $('#reminder-muted');
    if (title) title.value = reminder.title;
    if (text) text.value = reminder.content;
    if (time) time.value = toLocalInput(reminder.time);
    if (muted) muted.checked = !!reminder.muted;
    layer.classList.add('is-open');
    layer.setAttribute('aria-hidden', 'false');
    M.lockScroll();
    layer.dataset.locked = '1';
    window.setTimeout(() => title && title.focus(), 300);
  }

  function closeDialog() {
    const layer = $('#reminder-dialog');
    if (!layer) return;
    layer.classList.remove('is-open');
    layer.setAttribute('aria-hidden', 'true');
    if (layer.dataset.locked === '1') {
      M.unlockScroll();
      layer.dataset.locked = '0';
    }
    editingId = null;
  }

  function saveReminder() {
    const reminder = M.state.reminders.find((r) => r.id === editingId);
    if (!reminder) return;
    const title = $('#reminder-title');
    const text = $('#reminder-text');
    const time = $('#reminder-time');
    const muted = $('#reminder-muted');
    const nextTitle = title ? title.value.trim() : '';
    if (!nextTitle) {
      M.toast(M.t('reminderTitle'), 'danger');
      if (title) title.focus();
      return;
    }
    reminder.title = nextTitle;
    if (text) reminder.content = text.value.trim();
    if (time && time.value) reminder.time = new Date(time.value).toISOString();
    if (muted) reminder.muted = muted.checked;
    M.save();
    render();
    closeDialog();
    M.toast(M.t('reminderSaved'));
  }

  async function ensureNotificationPermission() {
    if (!('Notification' in window)) {
      return false;
    }
    if (Notification.permission === 'granted') return true;
    if (Notification.permission === 'denied') return false;
    try {
      const permission = await Notification.requestPermission();
      return permission === 'granted';
    } catch (err) {
      return false;
    }
  }

  async function toggleBell(reminder) {
    reminder.muted = !reminder.muted;
    if (!reminder.muted) {
      const granted = await ensureNotificationPermission();
      M.toast(granted ? M.t('notificationOn') : M.t('notificationDenied'), granted ? undefined : 'danger');
    } else {
      M.toast(M.t('muteOn'));
    }
    M.save();
    render();
  }

  function checkDue() {
    const now = Date.now();
    M.state.reminders.forEach((reminder) => {
      if (reminder.muted || notified.has(reminder.id)) return;
      const at = new Date(reminder.time).getTime();
      if (Number.isNaN(at)) return;
      if (at <= now && at > now - 60000) {
        notified.add(reminder.id);
        try {
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('Moenote · ' + reminder.title, {
              body: reminder.content,
              icon: 'assets/moe-avatar.jpg',
              tag: reminder.id
            });
          }
        } catch (err) {
          console.warn('[Moenote] notification failed', err);
        }
      }
    });
  }

  function bind() {
    render();
    checkDue();
    window.setInterval(checkDue, 30000);

    const grid = $('#sticky-grid');
    if (grid) {
      grid.addEventListener('click', (event) => {
        const edit = event.target.closest('[data-edit]');
        if (edit) {
          const reminder = M.state.reminders.find((r) => r.id === edit.dataset.edit);
          if (reminder) openDialog(reminder);
          return;
        }
        const bell = event.target.closest('[data-bell]');
        if (bell) {
          const reminder = M.state.reminders.find((r) => r.id === bell.dataset.bell);
          if (reminder) toggleBell(reminder);
        }
      });
    }

    const save = $('#save-reminder');
    if (save) save.addEventListener('click', saveReminder);
    document.querySelectorAll('[data-reminder-close]').forEach((el) => el.addEventListener('click', closeDialog));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeDialog();
    });
    document.addEventListener('moenote:settings', render);

    if (new URLSearchParams(window.location.search).get('panel') === 'edit' && M.state.reminders[0]) {
      window.setTimeout(() => openDialog(M.state.reminders[0]), 260);
    }
  }

  document.addEventListener('DOMContentLoaded', bind);
})();
