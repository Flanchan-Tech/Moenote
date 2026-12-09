/* ============================================================
   萌记 Moenote · cross-device sync
   ============================================================ */
(function () {
  'use strict';

  const M = window.Moe;
  const $ = (sel) => document.querySelector(sel);
  let syncing = false;

  const DEVICE_META = {
    phone: { icon: 'smartphone', color: '#2e8b7e' },
    web: { icon: 'monitor', color: '#669fce' },
    tablet: { icon: 'tablet', color: '#6c9a77' }
  };

  function lastSyncLabel() {
    const iso = M.state.sync.lastSync;
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    const now = new Date();
    const same = date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
    const time = M.formatTime(iso);
    return M.t('lastSync') + ' · ' + (same ? time : M.formatShortDate(iso) + ' ' + time);
  }

  function render() {
    const enabled = !!M.state.sync.enabled;
    const title = $('#sync-title');
    if (title) title.textContent = M.t(enabled ? 'allSynced' : 'syncOff');
    const last = $('#sync-last');
    if (last) last.textContent = lastSyncLabel();
    const status = $('#sync-status');
    if (status) status.classList.toggle('is-off', !enabled);
    const statusText = $('#sync-status-text');
    if (statusText) statusText.textContent = M.t(enabled ? 'syncOn' : 'syncOff');
    const autoDesc = $('#sync-auto-desc');
    if (autoDesc) autoDesc.textContent = M.t(enabled ? 'syncOn' : 'syncOff');
    const auto = $('#auto-sync');
    if (auto) auto.checked = enabled;

    const noteCount = $('#synced-notes');
    if (noteCount) noteCount.textContent = M.formatNumber(M.state.notes.length);
    const fileCount = $('#synced-files');
    if (fileCount) fileCount.textContent = M.formatNumber(M.state.files.length);

    const devices = M.state.sync.devices || [];
    const deviceCount = $('#device-count');
    if (deviceCount) deviceCount.textContent = M.formatNumber(devices.length);
    const list = $('#device-list');
    if (list) {
      list.innerHTML = devices.map((device) => {
        const meta = DEVICE_META[device.kind] || DEVICE_META.phone;
        return `
          <div class="device-row">
            <span class="device-row__icon" style="--device-color:${meta.color}">${M.icon(meta.icon)}</span>
            <span class="device-row__info">
              <span class="device-row__name">${M.escapeHtml(device.name)}</span>
              <span class="device-row__meta">MOENOTE ID · 2026</span>
            </span>
            <span class="device-row__badge ${device.current ? '' : 'device-row__badge--paired'}">${M.escapeHtml(M.t(device.current ? 'thisDevice' : 'paired'))}</span>
          </div>`;
      }).join('');
    }
  }

  function drawQr() {
    const grid = $('#qr-grid');
    if (!grid) return;
    const size = 21;
    let seed = 20261206;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    const inBox = (r, c, top, left) => r >= top && r < top + 7 && c >= left && c < left + 7;
    const finder = (r, c, top, left) => {
      if (!inBox(r, c, top, left)) return null;
      const rr = r - top;
      const cc = c - left;
      const ring = rr === 0 || rr === 6 || cc === 0 || cc === 6;
      const core = rr >= 2 && rr <= 4 && cc >= 2 && cc <= 4;
      return ring || core;
    };
    let cells = '';
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        let on;
        const f1 = finder(r, c, 0, 0);
        const f2 = finder(r, c, 0, 14);
        const f3 = finder(r, c, 14, 0);
        if (f1 !== null) on = f1;
        else if (f2 !== null) on = f2;
        else if (f3 !== null) on = f3;
        else if (r === 6 || c === 6) on = (r + c) % 2 === 0;
        else on = rand() > 0.54;
        cells += `<i class="${on ? 'is-on' : ''}"></i>`;
      }
    }
    grid.innerHTML = cells;
  }

  function syncNow() {
    if (syncing) return;
    syncing = true;
    const button = $('#sync-now');
    const span = button ? button.querySelector('span') : null;
    if (button) {
      button.disabled = true;
      button.classList.add('sync-spin');
    }
    if (span) span.textContent = M.t('syncing');
    window.setTimeout(() => {
      M.state.sync.lastSync = new Date().toISOString();
      M.save();
      render();
      if (button) {
        button.classList.remove('sync-spin');
        button.disabled = false;
      }
      if (span) span.textContent = M.t('syncNow');
      M.toast(M.t('syncDone'));
      syncing = false;
    }, 1200);
  }

  function copyCode() {
    const text = 'MOE-2026';
    const done = () => M.toast(M.t('copied'));
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => {
        M.toast(text);
      });
    } else {
      M.toast(text);
    }
  }

  function bind() {
    drawQr();
    render();

    const button = $('#sync-now');
    if (button) button.addEventListener('click', syncNow);
    const auto = $('#auto-sync');
    if (auto) {
      auto.addEventListener('change', () => {
        M.state.sync.enabled = auto.checked;
        M.save();
        render();
        M.toast(M.t(auto.checked ? 'syncOn' : 'syncOff'));
      });
    }
    const copy = $('#copy-code');
    if (copy) copy.addEventListener('click', copyCode);
    document.addEventListener('moenote:settings', render);
  }

  document.addEventListener('DOMContentLoaded', bind);
})();
