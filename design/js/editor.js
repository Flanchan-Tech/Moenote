/* ============================================================
   萌记 Moenote · rich text editor
   ============================================================ */
(function () {
  'use strict';

  const M = window.Moe;
  const $ = (sel, root) => (root || document).querySelector(sel);

  let note = null;
  let initialTitle = '';
  let initialHtml = '';
  let dirty = false;

  function nowLabel() {
    return M.formatFullDate(new Date().toISOString()).replace(/\s\d{2}:\d{2}$/, '');
  }

  function updateCount() {
    const editor = $('#editor-content');
    const count = $('#editor-count');
    if (!editor) return;
    const plain = M.stripHtml(editor.innerHTML);
    const empty = !plain && !editor.querySelector('img, hr');
    editor.classList.toggle('is-empty', empty);
    if (count) count.textContent = M.t('editorWords', { n: M.formatNumber(plain.replace(/\s+/g, '').length) });
    dirty = editor.innerHTML !== initialHtml || ($('#note-title') && $('#note-title').value !== initialTitle);
  }

  function exec(cmd, value) {
    const editor = $('#editor-content');
    if (!editor) return;
    editor.focus();
    try {
      document.execCommand('styleWithCSS', false, true);
      document.execCommand(cmd, false, value == null ? null : value);
    } catch (err) {
      console.warn('[Moenote] command failed', cmd, err);
    }
    updateCount();
  }

  function setBlock(tag) {
    const editor = $('#editor-content');
    if (!editor) return;
    editor.focus();
    const current = document.queryCommandValue('formatBlock');
    const next = String(current || '').toLowerCase() === tag ? 'p' : tag;
    try {
      document.execCommand('styleWithCSS', false, true);
      document.execCommand('formatBlock', false, '<' + next + '>');
    } catch (err) {
      console.warn(err);
    }
    updateCount();
  }

  function saveNote() {
    const titleEl = $('#note-title');
    const editor = $('#editor-content');
    if (!titleEl || !editor) return;
    const title = titleEl.value.trim();
    const html = editor.innerHTML;
    const plain = M.stripHtml(html);
    if (!title) {
      M.toast(M.t('editorTitleEmpty'), 'danger');
      titleEl.focus();
      return;
    }
    if (!plain.trim() && !editor.querySelector('img')) {
      M.toast(M.t('editorEmpty'), 'danger');
      editor.focus();
      return;
    }
    if (note) {
      note.title = title;
      note.content = html;
      note.updated = new Date().toISOString();
    } else {
      note = {
        id: M.uid(),
        title: title,
        content: html,
        date: new Date().toISOString(),
        updated: new Date().toISOString(),
        pinned: false,
        favoriteIds: []
      };
      M.state.notes.unshift(note);
    }
    M.save();
    dirty = false;
    initialTitle = title;
    initialHtml = html;
    M.toast(M.t('editorSaved'));
    window.setTimeout(() => {
      window.location.href = 'note.html?id=' + encodeURIComponent(note.id);
    }, 420);
  }

  async function leaveEditor(event) {
    if (!dirty) return;
    event.preventDefault();
    const ok = await M.confirm({
      title: M.t('leaveTitle'),
      message: M.t('editorBackConfirm'),
      confirmText: M.t('leaveConfirm'),
      danger: true
    });
    if (ok) {
      dirty = false;
      window.location.href = event.currentTarget.getAttribute('href') || 'home.html';
    }
  }

  function chooseLink() {
    const url = window.prompt(M.t('linkPrompt'), 'https://');
    if (url) exec('createLink', url);
  }

  function bind() {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');
    note = id ? M.getNote(id) : null;

    const titleEl = $('#note-title');
    const editor = $('#editor-content');
    const pageTitle = document.querySelector('body');
    if (!titleEl || !editor) return;

    editor.dataset.placeholder = M.t('editorPlaceholder');
    editor.setAttribute('aria-label', M.t('editorPlaceholder'));

    if (note) {
      titleEl.value = note.title;
      editor.innerHTML = note.content;
      if (pageTitle) pageTitle.dataset.pageTitle = 'editNoteTitle';
      const docTitle = M.t('editNoteTitle') + ' · ' + (M.state.settings.locale === 'en' ? 'Moenote' : '萌记 Moenote');
      document.title = docTitle;
      initialTitle = note.title;
      initialHtml = note.content;
      const back = $('#editor-back');
      if (back) back.setAttribute('href', 'note.html?id=' + encodeURIComponent(note.id));
      const date = $('#editor-date');
      if (date) date.textContent = M.formatShortDate(note.date) + ' · ' + nowLabel();
    } else {
      initialTitle = '';
      initialHtml = '';
      const date = $('#editor-date');
      if (date) date.textContent = nowLabel();
      const saved = document.querySelector('#save-note span');
      if (saved) saved.textContent = M.t('save');
    }
    updateCount();
    dirty = false;

    titleEl.addEventListener('input', updateCount);
    editor.addEventListener('input', updateCount);
    editor.addEventListener('blur', updateCount);

    $('#save-note').addEventListener('click', saveNote);
    $('#editor-back').addEventListener('click', leaveEditor);

    document.querySelectorAll('[data-cmd]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cmd = btn.dataset.cmd;
        if (cmd === 'createLink') chooseLink();
        else exec(cmd);
      });
    });
    document.querySelectorAll('[data-block]').forEach((btn) => {
      btn.addEventListener('click', () => setBlock(btn.dataset.block));
    });

    const fontFamily = $('#font-family');
    if (fontFamily) {
      fontFamily.addEventListener('change', () => {
        if (fontFamily.value) exec('fontName', fontFamily.value);
        fontFamily.value = '';
      });
    }
    const fontSize = $('#font-size');
    if (fontSize) {
      fontSize.addEventListener('change', () => exec('fontSize', fontSize.value));
    }
    const textColor = $('#text-color');
    if (textColor) textColor.addEventListener('input', () => exec('foreColor', textColor.value));
    const highlightColor = $('#highlight-color');
    if (highlightColor) highlightColor.addEventListener('input', () => exec('hiliteColor', highlightColor.value));

    const imageButton = $('#insert-image');
    const imageFile = $('#image-file');
    if (imageButton && imageFile) {
      imageButton.addEventListener('click', () => imageFile.click());
      imageFile.addEventListener('change', () => {
        const file = imageFile.files && imageFile.files[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
          M.toast(M.t('insertImage') + ' · ' + file.name, 'danger');
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          exec('insertImage', String(reader.result));
          imageFile.value = '';
        };
        reader.readAsDataURL(file);
      });
    }

    document.addEventListener('keydown', (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        saveNote();
      }
    });

    window.addEventListener('beforeunload', (event) => {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = '';
    });
  }

  document.addEventListener('DOMContentLoaded', bind);
})();
