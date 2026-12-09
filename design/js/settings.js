/* ============================================================
   萌记 Moenote · settings
   ============================================================ */
(function () {
  'use strict';

  const M = window.Moe;
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const SLOTS = ['drawer', 'writing', 'main', 'utility'];

  function paintTheme() {
    const s = M.state.settings;
    $$('#theme-presets [data-theme-preset]').forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.dataset.themePreset === s.themePreset ? 'true' : 'false');
    });

    const custom = s.customImages || {};
    let hasImages = false;
    SLOTS.forEach((slot) => {
      const image = custom[slot];
      if (image) hasImages = true;
      const preview = $('#upload-preview-' + slot);
      const label = document.querySelector('[data-upload-slot="' + slot + '"]');
      if (preview) preview.style.backgroundImage = image ? `url("${image}")` : '';
      if (label) label.classList.toggle('has-image', Boolean(image));
    });

    const apply = $('#apply-custom-theme');
    if (apply) apply.disabled = !hasImages || s.themePreset === 'custom';
    const state = $('#custom-theme-state');
    if (state) state.hidden = s.themePreset !== 'custom';
  }

  function paintBlur() {
    const s = M.state.settings;
    const range = $('#glass-range');
    const value = $('#glass-value');
    if (range) {
      range.value = String(s.blur);
      range.style.setProperty('--fill', Math.round((Number(s.blur) / 40) * 100) + '%');
    }
    if (value) value.textContent = M.t('glassValue', { n: s.blur });
  }

  function paint() {
    const s = M.state.settings;
    const name = $('#settings-name');
    if (name) name.value = s.name || '';
    const theme = $('#theme-toggle');
    if (theme) theme.checked = s.theme === 'dark';
    $$('#language-segment [data-lang]').forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.dataset.lang === s.locale ? 'true' : 'false');
    });
    $$('#theme-swatches [data-accent]').forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.dataset.accent === s.accent ? 'true' : 'false');
    });
    const customSwatch = $('#custom-accent-swatch');
    if (customSwatch) {
      const color = s.customAccent || '#2E8B7E';
      customSwatch.setAttribute('aria-pressed', s.accent === 'custom' ? 'true' : 'false');
      customSwatch.style.setProperty('--swatch', color);
      const inner = $('#custom-accent-inner');
      if (inner) inner.style.setProperty('--swatch', color);
      const input = $('#accent-color');
      if (input && input.value.toUpperCase() !== color.toUpperCase()) input.value = color.toLowerCase();
    }
    const exportPath = $('#export-path');
    if (exportPath) exportPath.value = s.exportLocation;
    const city = $('#weather-city');
    if (city) city.value = s.city;
    $$('#temp-segment [data-temp]').forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.dataset.temp === s.tempUnit ? 'true' : 'false');
    });
    paintTheme();
    paintBlur();
  }

  function readImage(file, callback, maxEdge) {
    if (!file || !file.type.startsWith('image/')) return;
    const max = maxEdge || 1600;
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        let width = image.naturalWidth || 1;
        let height = image.naturalHeight || 1;
        const scale = Math.min(1, max / Math.max(width, height));
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          callback(String(reader.result));
          return;
        }
        ctx.fillStyle = '#fffaf2';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(image, 0, 0, width, height);
        callback(canvas.toDataURL('image/jpeg', 0.84));
      };
      image.onerror = () => callback(String(reader.result));
      image.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  function bind() {
    paint();

    const name = $('#settings-name');
    if (name) {
      const commit = () => {
        const value = name.value.trim();
        if (!value) {
          name.value = M.state.settings.name || '萌奈';
          return;
        }
        M.setSetting('name', value, { i18n: false });
      };
      name.addEventListener('change', commit);
      name.addEventListener('blur', commit);
    }

    const avatar = $('#avatar-input');
    if (avatar) {
      avatar.addEventListener('change', () => {
        const file = avatar.files && avatar.files[0];
        readImage(file, (dataUrl) => {
          M.setSetting('avatar', dataUrl, { i18n: false });
          M.toast(M.t('avatarUpdated'));
        }, 512);
        avatar.value = '';
      });
    }

    $$('#language-segment [data-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.lang === M.state.settings.locale) return;
        M.setSetting('locale', btn.dataset.lang, { i18n: false });
        window.location.reload();
      });
    });

    $$('#theme-presets [data-theme-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        M.applyThemePreset(btn.dataset.themePreset);
        paint();
      });
    });

    $$('#theme-swatches [data-accent]').forEach((btn) => {
      btn.addEventListener('click', () => {
        M.setSetting('accent', btn.dataset.accent);
        paint();
      });
    });

    const accentColor = $('#accent-color');
    if (accentColor) {
      accentColor.addEventListener('input', () => {
        M.state.settings.accent = 'custom';
        M.state.settings.customAccent = accentColor.value.toUpperCase();
        M.save();
        M.applySettings();
        paint();
      });
    }

    const theme = $('#theme-toggle');
    if (theme) {
      theme.addEventListener('change', () => {
        M.setSetting('theme', theme.checked ? 'dark' : 'light');
        paint();
      });
    }

    $$('[data-upload-input]').forEach((input) => {
      input.addEventListener('change', () => {
        const file = input.files && input.files[0];
        if (!file) return;
        if (file.size > 6 * 1024 * 1024) {
          M.toast(M.t('imageTooLarge'), 'danger');
          input.value = '';
          return;
        }
        const slot = input.dataset.uploadInput;
        if (!SLOTS.includes(slot)) return;
        readImage(file, (dataUrl) => {
          const s = M.state.settings;
          const enteringCustom = s.themePreset !== 'custom';
          if (!s.customImages) s.customImages = { drawer: '', writing: '', main: '' };
          s.customImages[slot] = dataUrl;
          if (!s.customFirstImage) s.customFirstImage = dataUrl;
          if (enteringCustom) {
            M.applyThemePreset('custom');
          } else {
            M.save();
            M.applySettings();
          }
          paint();
          M.toast(M.t('customThemeUploaded'));
        });
        input.value = '';
      });
    });

    const applyCustom = $('#apply-custom-theme');
    if (applyCustom) {
      applyCustom.addEventListener('click', () => {
        const images = M.state.settings.customImages || {};
        if (!SLOTS.some((slot) => images[slot])) return;
        M.applyThemePreset('custom');
        paint();
      });
    }

    const range = $('#glass-range');
    if (range) {
      range.addEventListener('input', () => {
        const value = Number(range.value);
        document.documentElement.style.setProperty('--glass-blur', value + 'px');
        const label = $('#glass-value');
        if (label) label.textContent = M.t('glassValue', { n: value });
        range.style.setProperty('--fill', Math.round((value / 40) * 100) + '%');
      });
      range.addEventListener('change', () => {
        M.setSetting('blur', Number(range.value), { i18n: false });
        paintBlur();
      });
    }

    const exportPath = $('#export-path');
    if (exportPath) {
      exportPath.addEventListener('change', () => {
        M.setSetting('exportLocation', exportPath.value, { i18n: false });
      });
    }

    const city = $('#weather-city');
    if (city) {
      city.addEventListener('change', () => {
        M.setSetting('city', city.value, { i18n: false });
      });
    }

    $$('#temp-segment [data-temp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        M.setSetting('tempUnit', btn.dataset.temp, { i18n: false });
        paint();
      });
    });
  }

  document.addEventListener('DOMContentLoaded', bind);
})();
