/* ============================================================
   萌记 Moenote · files
   ============================================================ */
(function () {
  'use strict';

  const M = window.Moe;
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  let filter = 'all';

  const TYPE_META = {
    md: { icon: 'file-text', color: '#8370c5', label: 'MARKDOWN' },
    txt: { icon: 'file-text', color: '#6f8596', label: 'TEXT' },
    doc: { icon: 'file-text', color: '#669fce', label: 'DOCX' },
    docx: { icon: 'file-text', color: '#669fce', label: 'DOCX' },
    pdf: { icon: 'file', color: '#d95484', label: 'PDF' },
    image: { icon: 'image-file', color: '#6c9a77', label: 'IMAGE' },
    other: { icon: 'paperclip', color: '#8a7a91', label: 'FILE' }
  };

  function typeOf(file) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (ext === 'md' || ext === 'markdown') return 'md';
    if (ext === 'txt') return 'txt';
    if (ext === 'doc' || ext === 'docx') return 'doc';
    if (ext === 'pdf') return 'pdf';
    if (/^(png|jpe?g|gif|webp|heic|svg)$/.test(ext)) return 'image';
    return 'other';
  }

  function formatSize(bytes) {
    if (!bytes && bytes !== 0) return '';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1024 / 1024).toFixed(1) + ' MB';
  }

  function visibleFiles() {
    return M.state.files.filter((file) => {
      if (filter === 'all') return true;
      if (filter === 'images') return file.type === 'image';
      return file.type !== 'image';
    });
  }

  function fileCard(file) {
    const meta = TYPE_META[file.type] || TYPE_META.other;
    return `
      <button class="file-card" type="button" data-file="${M.escapeHtml(file.name)}" style="--file-color:${meta.color};">
        <span class="file-card__icon">${M.icon(meta.icon)}</span>
        <span class="file-card__info">
          <span class="file-card__name">${M.escapeHtml(file.name)}</span>
          <span class="file-card__meta">
            <span>${meta.label}</span>
            <span class="dot"></span>
            <span>${M.escapeHtml(file.size)}</span>
            <span class="dot"></span>
            <span>${M.escapeHtml(file.date)}</span>
          </span>
        </span>
        <span class="file-card__action">${M.icon('chevron-right')}</span>
      </button>`;
  }

  function render() {
    const list = $('#file-list');
    if (!list) return;
    const files = visibleFiles();
    list.innerHTML = files.map(fileCard).join('');
    const count = $('#file-count');
    if (count) count.textContent = M.t('fileCount', { n: M.formatNumber(files.length) });
    const empty = $('#file-empty');
    if (empty) empty.hidden = files.length > 0;
  }

  function importFiles(fileList) {
    if (!fileList || !fileList.length) return;
    Array.from(fileList).forEach((file) => {
      const type = typeOf(file);
      M.state.files.unshift({
        id: M.uid(),
        name: file.name,
        type,
        size: formatSize(file.size),
        date: new Date().toISOString().slice(0, 10)
      });
    });
    M.save();
    render();
    M.toast(M.t('fileImported'));
  }

  function bind() {
    render();

    $$('#file-filters [data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        filter = btn.dataset.filter;
        $$('#file-filters [data-filter]').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        render();
      });
    });

    const input = $('#file-input');
    const openPicker = () => input && input.click();
    const importBtn = $('#import-file');
    if (importBtn) importBtn.addEventListener('click', openPicker);
    const emptyBtn = $('#empty-import');
    if (emptyBtn) emptyBtn.addEventListener('click', openPicker);
    if (input) {
      input.addEventListener('change', () => {
        importFiles(input.files);
        input.value = '';
      });
    }

    const list = $('#file-list');
    if (list) {
      list.addEventListener('click', (event) => {
        const card = event.target.closest('[data-file]');
        if (!card) return;
        M.toast(M.t('fileOpen') + ' · ' + card.dataset.file);
      });
    }
  }

  document.addEventListener('DOMContentLoaded', bind);
})();
