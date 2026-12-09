/* ============================================================
   萌记 Moenote · favorites / collections
   ============================================================ */
(function () {
  'use strict';

  const M = window.Moe;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const PRESET_COLORS = ['#d95484', '#d97b4a', '#d9a63c', '#6c9a77', '#669fce', '#8370c5', '#8a6b7c', '#4f7f8e'];
  const openIds = new Set();
  let editingId = null;
  let selectedColor = PRESET_COLORS[0];
  let suppressClick = false;

  function ensureDefault() {
    if (M.state.collections.length) return;
    M.state.collections.push({
      id: M.uid(),
      title: M.t('myFavorites'),
      color: PRESET_COLORS[0],
      isDefault: true
    });
    M.save();
  }

  function collectionNotes(collection) {
    return M.sortedNotes().filter((note) => Array.isArray(note.favoriteIds) && note.favoriteIds.includes(collection.id));
  }

  function noteRow(note) {
    const plain = M.stripHtml(note.content);
    return `
      <div class="fav-swipe" data-fav-note="${note.id}">
        <button class="fav-remove" type="button" data-remove="${note.id}" aria-label="${M.escapeHtml(M.t('removeFromCollection'))}">
          ${M.icon('trash')}
          <span>${M.escapeHtml(M.t('removeFromCollection'))}</span>
        </button>
        <a class="fav-note" href="note.html?id=${encodeURIComponent(note.id)}">
          <p class="fav-note__title">${M.escapeHtml(note.title)}</p>
          <p class="fav-note__excerpt">${M.escapeHtml(plain.slice(0, 20))}${plain.length > 20 ? '…' : ''}</p>
          <div class="fav-note__meta">
            <span>${M.formatShortDate(note.date)}</span>
            <span>·</span>
            <span>${M.formatNumber(M.wordCount(note.content))} ${M.escapeHtml(M.t('wordUnit'))}</span>
          </div>
        </a>
      </div>`;
  }

  function collectionCard(collection) {
    const notes = collectionNotes(collection);
    const open = openIds.has(collection.id);
    return `
      <article class="collection ${open ? 'is-open' : ''}" data-collection="${collection.id}">
        <div class="collection__head">
          <button class="collection__edit" type="button" data-edit="${collection.id}" aria-label="${M.escapeHtml(M.t('editCollection'))}">
            ${M.icon('edit', 'icon--sm')}
          </button>
          <span class="collection__dot" style="--collection-color:${collection.color}"></span>
          <button class="collection__toggle" type="button" data-toggle="${collection.id}" aria-expanded="${open ? 'true' : 'false'}" aria-label="${M.escapeHtml(open ? M.t('collapseCollection') : M.t('expandCollection'))}">
            <span class="collection__names">
              <span class="collection__title">
                ${M.escapeHtml(collection.title)}
                ${collection.isDefault ? `<span class="collection__default">${M.escapeHtml(M.t('defaultCollection'))}</span>` : ''}
              </span>
              <span class="collection__count">${M.escapeHtml(M.t('notesCount', { n: notes.length }))}</span>
            </span>
            <span class="collection__chevron">${M.icon('chevron-down')}</span>
          </button>
        </div>
        <div class="collection__body">
          ${notes.length ? notes.map(noteRow).join('') : `<p class="collection__empty">${M.escapeHtml(M.t('noNotesInCollection'))}</p>`}
        </div>
      </article>`;
  }

  function render() {
    ensureDefault();
    const list = $('#favorites-list');
    const total = $('#collection-total');
    if (total) total.textContent = M.formatNumber(M.state.collections.length);
    if (!list) return;
    list.innerHTML = M.state.collections.map(collectionCard).join('');
  }

  function buildColors() {
    const wrap = $('#collection-colors');
    if (!wrap) return;
    wrap.innerHTML = PRESET_COLORS.map((color) => `
      <button class="color-swatch" type="button" data-color="${color}" aria-label="${color}" aria-pressed="${color.toLowerCase() === selectedColor.toLowerCase() ? 'true' : 'false'}">
        <span style="--swatch:${color}"></span>
      </button>`).join('') + `
      <label class="color-custom" style="--swatch:${selectedColor}" title="${M.escapeHtml(M.t('customColor'))}">
        <span class="color-custom__ring"><span class="color-custom__inner" id="custom-color-inner" style="--swatch:${selectedColor}"></span></span>
        <input type="color" id="custom-color" value="${/^#[0-9a-f]{6}$/i.test(selectedColor) ? selectedColor : '#2e8b7e'}" aria-label="${M.escapeHtml(M.t('customColor'))}">
      </label>`;
    bindColorEvents();
  }

  function paintColor() {
    $$('#collection-colors [data-color]').forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.dataset.color.toLowerCase() === selectedColor.toLowerCase() ? 'true' : 'false');
    });
    const custom = $('.color-custom');
    if (custom) custom.style.setProperty('--swatch', selectedColor);
    const inner = $('#custom-color-inner');
    if (inner) inner.style.setProperty('--swatch', selectedColor);
    const preview = $('#collection-preview-dot');
    if (preview) preview.style.setProperty('--preview-color', selectedColor);
  }

  function bindColorEvents() {
    $$('#collection-colors [data-color]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedColor = btn.dataset.color;
        paintColor();
      });
    });
    const custom = $('#custom-color');
    if (custom) {
      custom.addEventListener('input', () => {
        selectedColor = custom.value;
        paintColor();
      });
    }
  }

  function updateCounter() {
    const input = $('#collection-name');
    const counter = $('#collection-name-counter');
    const preview = $('#collection-preview-name');
    if (input && counter) counter.textContent = input.value.length + ' / 20';
    if (input && preview) preview.textContent = input.value.trim() || M.t('collectionName');
  }

  function openDialog(collection) {
    const layer = $('#collection-dialog');
    if (!layer) return;
    editingId = collection ? collection.id : null;
    selectedColor = collection ? collection.color : PRESET_COLORS[0];
    const title = $('#collection-dialog-title');
    const input = $('#collection-name');
    const del = $('#delete-collection');
    if (title) title.textContent = M.t(collection ? 'editCollection' : 'createCollection');
    if (input) input.value = collection ? collection.title : '';
    if (del) del.classList.toggle('is-visible', !!(collection && !collection.isDefault));
    buildColors();
    paintColor();
    updateCounter();
    layer.classList.add('is-open');
    layer.setAttribute('aria-hidden', 'false');
    M.lockScroll();
    layer.dataset.locked = '1';
    window.setTimeout(() => input && input.focus(), 300);
  }

  function closeDialog() {
    const layer = $('#collection-dialog');
    if (!layer) return;
    layer.classList.remove('is-open');
    layer.setAttribute('aria-hidden', 'true');
    if (layer.dataset.locked === '1') {
      M.unlockScroll();
      layer.dataset.locked = '0';
    }
    editingId = null;
  }

  function saveCollection() {
    const input = $('#collection-name');
    if (!input) return;
    const name = input.value.trim();
    if (!name) {
      M.toast(M.t('collectionName'), 'danger');
      input.focus();
      return;
    }
    if (editingId) {
      const col = M.getCollection(editingId);
      if (col) {
        col.title = name.slice(0, 20);
        col.color = selectedColor;
      }
    } else {
      M.state.collections.push({
        id: M.uid(),
        title: name.slice(0, 20),
        color: selectedColor
      });
      openIds.add(M.state.collections[M.state.collections.length - 1].id);
    }
    M.save();
    render();
    closeDialog();
    M.toast(M.t('collectionSaved'));
  }

  async function deleteCollection() {
    const col = editingId ? M.getCollection(editingId) : null;
    if (!col || col.isDefault) return;
    const ok = await M.confirm({
      title: M.t('deleteCollection'),
      message: M.t('collectionDeleteMsg', { title: col.title }),
      confirmText: M.t('delete'),
      danger: true
    });
    if (!ok) return;
    M.state.collections = M.state.collections.filter((c) => c.id !== col.id);
    M.state.notes.forEach((note) => {
      if (Array.isArray(note.favoriteIds)) note.favoriteIds = note.favoriteIds.filter((id) => id !== col.id);
    });
    openIds.delete(col.id);
    M.save();
    render();
    closeDialog();
    M.toast(M.t('collectionDeleted'), 'danger');
  }

  function closeAllSwipes(except) {
    $$('.fav-swipe.is-open').forEach((row) => {
      if (row !== except) row.classList.remove('is-open');
    });
  }

  function bindSwipe() {
    const list = $('#favorites-list');
    if (!list) return;
    let drag = null;

    list.addEventListener('pointerdown', (event) => {
      const row = event.target.closest('.fav-swipe');
      if (!row) return;
      if (event.target.closest('[data-remove]')) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      const card = row.querySelector('.fav-note');
      row.classList.add('is-dragging');
      drag = {
        row,
        card,
        startX: event.clientX,
        startY: event.clientY,
        dx: 0,
        moved: false,
        wasOpen: row.classList.contains('is-open')
      };
    });

    list.addEventListener('pointermove', (event) => {
      if (!drag) return;
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      if (!drag.moved) {
        if (Math.abs(dx) < 8 || Math.abs(dx) <= Math.abs(dy)) return;
        drag.moved = true;
      }
      drag.dx = dx;
      const base = drag.wasOpen ? -86 : 0;
      const next = Math.max(-96, Math.min(0, base + dx));
      drag.card.style.transform = `translateX(${next}px)`;
      if (event.cancelable) event.preventDefault();
    });

    const finish = () => {
      if (!drag) return;
      const row = drag.row;
      const card = drag.card;
      row.classList.remove('is-dragging');
      card.style.transform = '';
      if (drag.moved) {
        if (drag.dx < -36) {
          closeAllSwipes(row);
          row.classList.add('is-open');
        } else if (drag.dx > 24) {
          row.classList.remove('is-open');
        } else {
          row.classList.toggle('is-open', drag.wasOpen);
        }
        suppressClick = true;
        window.setTimeout(() => { suppressClick = false; }, 320);
      }
      drag = null;
    };

    list.addEventListener('pointerup', finish);
    list.addEventListener('pointercancel', finish);

    list.addEventListener('click', (event) => {
      const row = event.target.closest('.fav-swipe');
      if (!row) return;
      if (suppressClick && event.target.closest('.fav-note')) {
        event.preventDefault();
        return;
      }
      const remove = event.target.closest('[data-remove]');
      if (remove) {
        event.preventDefault();
        const note = M.getNote(remove.dataset.remove);
        const collectionEl = row.closest('[data-collection]');
        const col = collectionEl ? M.getCollection(collectionEl.dataset.collection) : null;
        if (note && col) {
          note.favoriteIds = (note.favoriteIds || []).filter((id) => id !== col.id);
          M.save();
          render();
          M.toast(M.t('removedFromCollection'));
        }
        return;
      }
      if (row.classList.contains('is-open')) {
        event.preventDefault();
        row.classList.remove('is-open');
      }
    });

    list.addEventListener('click', (event) => {
      const edit = event.target.closest('[data-edit]');
      if (edit) {
        event.preventDefault();
        openDialog(M.getCollection(edit.dataset.edit));
        return;
      }
      const toggle = event.target.closest('[data-toggle]');
      if (toggle) {
        event.preventDefault();
        const id = toggle.dataset.toggle;
        if (openIds.has(id)) openIds.delete(id);
        else openIds.add(id);
        render();
      }
    });

    document.addEventListener('pointerdown', (event) => {
      if (!event.target.closest('.fav-swipe')) closeAllSwipes();
    });
  }

  function bind() {
    ensureDefault();
    if (M.state.collections[0]) openIds.add(M.state.collections[0].id);
    render();
    bindSwipe();

    const add = $('#add-collection');
    if (add) add.addEventListener('click', () => openDialog(null));
    const add2 = $('#new-collection');
    if (add2) add2.addEventListener('click', () => openDialog(null));

    const name = $('#collection-name');
    if (name) {
      name.addEventListener('input', updateCounter);
      name.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
          event.preventDefault();
          saveCollection();
        }
      });
    }
    const save = $('#save-collection');
    if (save) save.addEventListener('click', saveCollection);
    const del = $('#delete-collection');
    if (del) del.addEventListener('click', deleteCollection);
    $$('[data-collection-close]').forEach((el) => el.addEventListener('click', closeDialog));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        closeDialog();
        closeAllSwipes();
      }
    });

    const previewPanel = new URLSearchParams(window.location.search).get('panel');
    if (previewPanel === 'new') {
      window.setTimeout(() => openDialog(null), 260);
    } else if (previewPanel === 'collection' && M.state.collections[0]) {
      window.setTimeout(() => openDialog(M.state.collections[0]), 260);
    }
  }

  document.addEventListener('DOMContentLoaded', bind);
})();
