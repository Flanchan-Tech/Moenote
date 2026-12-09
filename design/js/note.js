/* ============================================================
   萌记 Moenote · note reader
   ============================================================ */
(function () {
  'use strict';

  const M = window.Moe;
  const $ = (sel) => document.querySelector(sel);

  let note = null;

  function renderCollections() {
    const meta = $('#note-meta');
    if (!meta || !note) return;
    const ids = Array.isArray(note.favoriteIds) ? note.favoriteIds : [];
    const tags = ids.map((id) => M.getCollection(id)).filter(Boolean).slice(0, 3);
    meta.innerHTML = `
      <span>${M.formatNumber(M.wordCount(note.content))} ${M.escapeHtml(M.t('wordUnit'))}</span>
      <span class="dot"></span>
      <span>${M.escapeHtml(M.formatFullDate(note.date))}</span>
      ${tags.map((c) => `<span class="note-collection-tag" style="--tag:${c.color}"><i></i>${M.escapeHtml(c.title)}</span>`).join('')}
    `;
  }

  function setReading(on) {
    document.body.classList.toggle('reading', on);
    const topbar = document.querySelector('.app-topbar');
    if (topbar) topbar.style.display = on ? 'none' : '';
    const btn = $('#reading-toggle span');
    if (btn) btn.textContent = M.t(on ? 'exitReading' : 'readingMode');
    const toggle = $('#reading-toggle');
    if (toggle) toggle.setAttribute('aria-pressed', on ? 'true' : 'false');
  }

  function bind() {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id') || (M.state.notes[0] && M.state.notes[0].id);
    note = id ? M.getNote(id) : null;

    if (!note) {
      const sheet = $('#note-sheet');
      const empty = $('#note-empty');
      if (sheet) sheet.hidden = true;
      if (empty) empty.hidden = false;
      const actions = $('.note-toolbar__actions');
      if (actions) actions.hidden = true;
      document.title = (M.state.settings.locale === 'en' ? 'Note not found' : '笔记不存在') + ' · ' + (M.state.settings.locale === 'en' ? 'Moenote' : '萌记 Moenote');
      return;
    }

    const title = $('#note-title');
    const body = $('#note-body');
    const kicker = $('#note-kicker');
    const signDate = $('#note-sign-date');
    const edit = $('#edit-note');
    if (title) title.textContent = note.title;
    if (body) body.innerHTML = note.content;
    if (kicker) kicker.textContent = 'PRIVATE NOTE · ' + M.formatShortDate(note.date);
    if (signDate) signDate.textContent = M.formatFullDate(note.date).replace(/\s\d{2}:\d{2}$/, '');
    if (edit) edit.setAttribute('href', 'editor.html?id=' + encodeURIComponent(note.id));
    renderCollections();
    document.title = note.title + ' · ' + (M.state.settings.locale === 'en' ? 'Moenote' : '萌记 Moenote');

    const save = $('#save-note');
    if (save) {
      save.addEventListener('click', () => {
        M.save();
        M.toast(M.t('noteSaved'));
      });
    }

    const readingBtn = $('#reading-toggle');
    if (readingBtn) {
      readingBtn.addEventListener('click', () => {
        const on = !document.body.classList.contains('reading');
        setReading(on);
        if (on) window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }
    const exit = $('#reading-exit');
    if (exit) exit.addEventListener('click', () => setReading(false));

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && document.body.classList.contains('reading')) setReading(false);
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        M.save();
        M.toast(M.t('noteSaved'));
      }
    });

    document.addEventListener('moenote:settings', renderCollections);
  }

  document.addEventListener('DOMContentLoaded', bind);
})();
