/* ============================================================
   萌记 Moenote · notes home
   ============================================================ */
(function () {
  'use strict';

  const M = window.Moe;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  let query = '';
  let filter = 'all';
  let exportNoteId = null;
  let exportFormat = 'md';

  function greetingKey() {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return 'greetingMorning';
    if (hour >= 12 && hour < 18) return 'greetingAfternoon';
    return 'greetingEvening';
  }

  function paintMeta() {
    const greet = $('#greeting-text');
    if (greet) greet.textContent = M.t(greetingKey());
    const weather = M.getWeather(M.state.settings.city);
    const cityKey = 'city' + M.state.settings.city.charAt(0).toUpperCase() + M.state.settings.city.slice(1);
    const temp = $('#home-weather-temp');
    const city = $('#home-weather-city');
    const icon = $('#home-weather-icon use');
    if (temp) temp.textContent = M.formatTemp(weather.now.high);
    if (city) city.textContent = M.t(cityKey) + ' · ' + M.t(weather.now.condition);
    if (icon) icon.setAttribute('href', 'icons.svg#' + weather.now.icon);
  }

  function noteIsFavorite(note) {
    return Array.isArray(note.favoriteIds) && note.favoriteIds.length > 0;
  }

  function filteredNotes() {
    const q = query.trim().toLowerCase();
    return M.sortedNotes().filter((note) => {
      if (filter === 'pinned' && !note.pinned) return false;
      if (filter === 'favorite' && !noteIsFavorite(note)) return false;
      if (!q) return true;
      const haystack = (note.title + ' ' + M.stripHtml(note.content)).toLowerCase();
      return haystack.includes(q);
    });
  }

  function noteCard(note) {
    const excerpt = M.stripHtml(note.content);
    const preview = excerpt.length > 20 ? excerpt.slice(0, 20) + '…' : excerpt;
    const words = M.wordCount(note.content);
    const fav = noteIsFavorite(note);
    return `
      <div class="swipe-shell" data-note-id="${note.id}">
        <div class="swipe-actions" aria-hidden="false">
          <button class="swipe-action swipe-action--pin" type="button" data-action="pin" aria-label="${M.escapeHtml(M.t(note.pinned ? 'unpin' : 'pin'))}">
            ${M.icon('pin')}
            <span>${M.escapeHtml(M.t(note.pinned ? 'unpin' : 'pinAction'))}</span>
          </button>
          <button class="swipe-action swipe-action--star" type="button" data-action="star" aria-label="${M.escapeHtml(M.t(fav ? 'unfavorite' : 'favorite'))}">
            ${M.icon('star')}
            <span>${M.escapeHtml(M.t('starAction'))}</span>
          </button>
          <button class="swipe-action swipe-action--export" type="button" data-action="export" aria-label="${M.escapeHtml(M.t('exportAction'))}">
            ${M.icon('export')}
            <span>${M.escapeHtml(M.t('exportAction'))}</span>
          </button>
          <button class="swipe-action swipe-action--delete" type="button" data-action="delete" aria-label="${M.escapeHtml(M.t('deleteAction'))}">
            ${M.icon('trash')}
            <span>${M.escapeHtml(M.t('deleteAction'))}</span>
          </button>
        </div>
        <div class="note-card">
          <a class="note-card__link" href="note.html?id=${encodeURIComponent(note.id)}" aria-label="${M.escapeHtml(note.title)}"></a>
          <div class="note-card__top">
            <h2 class="note-card__title">
              ${note.pinned ? `<span class="pin-tag">${M.icon('pin')}${M.escapeHtml(M.t('pinnedTag'))}</span>` : ''}
              ${M.escapeHtml(note.title)}
            </h2>
            <span class="note-card__date">${M.formatShortDate(note.date)}</span>
          </div>
          <p class="note-card__excerpt">${M.escapeHtml(preview)}</p>
          <div class="note-card__meta">
            <span>${M.formatNumber(words)} ${M.escapeHtml(M.t('wordUnit'))}</span>
            <span class="dot"></span>
            <span>${M.escapeHtml(M.t('updatedAt'))} ${M.formatShortDate(note.updated || note.date)}</span>
            <button class="note-card__grip" type="button" data-grip aria-label="管理笔记">
              ${M.icon('more')}
            </button>
          </div>
        </div>
      </div>`;
  }

  function render() {
    const list = $('#note-list');
    const notes = filteredNotes();
    if (list) list.innerHTML = notes.map(noteCard).join('');
    const count = $('#note-count');
    if (count) count.textContent = M.formatNumber(notes.length);

    const empty = $('#home-empty');
    const emptyTitle = $('#empty-title');
    const emptyDesc = $('#empty-desc');
    const emptyAction = $('#empty-action');
    if (!empty) return;
    const isSearching = !!(query.trim() || filter !== 'all');
    const total = M.state.notes.length;
    if (notes.length === 0) {
      empty.hidden = false;
      if (total === 0) {
        emptyTitle.textContent = M.t('emptyNotesTitle');
        emptyDesc.textContent = M.t('emptyNotesDesc');
        emptyAction.innerHTML = M.icon('plus') + `<span>${M.escapeHtml(M.t('newNote'))}</span>`;
        emptyAction.setAttribute('href', 'editor.html');
        emptyAction.dataset.mode = 'new';
      } else {
        emptyTitle.textContent = M.t('emptySearchTitle');
        emptyDesc.textContent = M.t('emptySearchDesc');
        emptyAction.innerHTML = M.icon('search') + `<span>${M.escapeHtml(M.t('emptySearchBtn'))}</span>`;
        emptyAction.removeAttribute('href');
        emptyAction.dataset.mode = 'clear';
      }
      emptyAction.dataset.searching = isSearching ? '1' : '0';
    } else {
      empty.hidden = true;
    }
  }

  function closeAllSwipes(except) {
    $$('.swipe-shell.is-open').forEach((shell) => {
      if (shell !== except) shell.classList.remove('is-open');
    });
  }

  async function togglePin(note) {
    note.pinned = !note.pinned;
    note.updated = new Date().toISOString();
    M.save();
    render();
    M.toast(note.pinned ? M.t('notePinned') : M.t('noteUnpinned'));
  }

  function toggleFavorite(note) {
    let collection = M.state.collections.find((c) => c.isDefault) || M.state.collections[0];
    if (!collection) {
      collection = { id: M.uid(), title: M.t('myFavorites'), color: '#2e8b7e', isDefault: true };
      M.state.collections.push(collection);
    }
    const ids = Array.isArray(note.favoriteIds) ? note.favoriteIds : [];
    const exists = ids.includes(collection.id);
    note.favoriteIds = exists ? ids.filter((id) => id !== collection.id) : ids.concat(collection.id);
    M.save();
    render();
    M.toast(exists ? M.t('noteUnfavorited') : M.t('noteFavorited'));
  }

  async function deleteNote(note) {
    const ok = await M.confirm({
      title: M.t('deleteNoteTitle'),
      message: M.t('deleteNoteMsg', { title: note.title }),
      confirmText: M.t('deleteConfirm'),
      danger: true
    });
    if (!ok) return;
    M.state.notes = M.state.notes.filter((n) => n.id !== note.id);
    M.save();
    render();
    M.toast(M.t('noteDeleted'), 'danger');
  }

  function setExportFormat(format) {
    exportFormat = format;
    $$('.format-btn').forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.dataset.format === format ? 'true' : 'false');
    });
    const hint = $('#export-format-hint');
    if (hint) {
      hint.textContent = format === 'pdf' ? M.t('exportPdfHint') : format === 'docx' ? M.t('exportDocxHint') : '';
    }
  }

  function openExport(note) {
    exportNoteId = note.id;
    const layer = $('#export-layer');
    const name = $('#export-name');
    if (name) name.value = note.title;
    const loc = $('#export-location');
    if (loc) {
      loc.textContent = M.state.settings.exportLocation === 'documents' ? M.t('exportLocationDocuments') : M.t('exportLocationDownloads');
    }
    setExportFormat('md');
    if (layer) {
      layer.classList.add('is-open');
      layer.setAttribute('aria-hidden', 'false');
      M.lockScroll();
      layer.dataset.locked = '1';
      window.setTimeout(() => name && name.focus(), 300);
    }
  }

  function closeExport() {
    const layer = $('#export-layer');
    if (!layer) return;
    layer.classList.remove('is-open');
    layer.setAttribute('aria-hidden', 'true');
    if (layer.dataset.locked === '1') {
      M.unlockScroll();
      layer.dataset.locked = '0';
    }
  }

  /* ---------- text conversion ---------- */

  function htmlToText(html) {
    const div = document.createElement('div');
    div.innerHTML = html;
    div.querySelectorAll('br').forEach((br) => br.replaceWith('\n'));
    div.querySelectorAll('p, h1, h2, h3, h4, blockquote, li, tr').forEach((el) => {
      el.append('\n');
    });
    return (div.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
  }

  function htmlToMarkdown(title, html) {
    const div = document.createElement('div');
    div.innerHTML = html;

    function inline(node) {
      return Array.from(node.childNodes).map((child) => {
        if (child.nodeType === 3) return child.textContent;
        if (child.nodeType !== 1) return '';
        const tag = child.tagName.toLowerCase();
        const inner = inline(child);
        if (tag === 'strong' || tag === 'b') return '**' + inner + '**';
        if (tag === 'em' || tag === 'i') return '*' + inner + '*';
        if (tag === 'u') return '<u>' + inner + '</u>';
        if (tag === 's' || tag === 'strike' || tag === 'del') return '~~' + inner + '~~';
        if (tag === 'mark') return '==' + inner + '==';
        if (tag === 'br') return '\n';
        if (tag === 'a') return '[' + inner + '](' + (child.getAttribute('href') || '') + ')';
        if (tag === 'span' && child.style && child.style.color) return '<span style="color:' + child.style.color + '">' + inner + '</span>';
        return inner;
      }).join('');
    }

    let out = '# ' + title + '\n\n';
    Array.from(div.children).forEach((el) => {
      const tag = el.tagName.toLowerCase();
      if (/^h[1-6]$/.test(tag)) {
        out += '#'.repeat(Number(tag.slice(1))) + ' ' + inline(el) + '\n\n';
      } else if (tag === 'p') {
        out += inline(el) + '\n\n';
      } else if (tag === 'blockquote') {
        out += '> ' + inline(el).replace(/\n/g, '\n> ') + '\n\n';
      } else if (tag === 'ul' || tag === 'ol') {
        Array.from(el.children).forEach((li, index) => {
          out += (tag === 'ul' ? '- ' : (index + 1) + '. ') + inline(li) + '\n';
        });
        out += '\n';
      } else {
        out += inline(el) + '\n\n';
      }
    });
    return (out + '\n').replace(/\n{4,}/g, '\n\n\n').trim() + '\n';
  }

  function downloadBlob(filename, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 2500);
  }

  function colorToHex(value) {
    if (!value) return null;
    if (/^#[0-9a-f]{3,8}$/i.test(value)) {
      let hex = value.slice(1);
      if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
      return hex.slice(0, 6).toUpperCase();
    }
    const nums = value.match(/\d+/g);
    if (!nums || nums.length < 3) return null;
    return nums.slice(0, 3).map((n) => Math.min(255, Number(n)).toString(16).padStart(2, '0')).join('').toUpperCase();
  }

  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i += 1) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  function zipStore(files) {
    const encoder = new TextEncoder();
    const now = new Date();
    const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    const locals = [];
    const centrals = [];
    let offset = 0;

    files.forEach((file) => {
      const name = encoder.encode(file.name);
      const data = typeof file.data === 'string' ? encoder.encode(file.data) : new Uint8Array(file.data);
      const crc = crc32(data);

      const local = new Uint8Array(30 + name.length + data.length);
      const lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, dosTime, true);
      lv.setUint16(12, dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, name.length, true);
      lv.setUint16(28, 0, true);
      local.set(name, 30);
      local.set(data, 30 + name.length);
      locals.push(local);

      const central = new Uint8Array(46 + name.length);
      const cv = new DataView(central.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, dosTime, true);
      cv.setUint16(14, dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, name.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      central.set(name, 46);
      centrals.push(central);

      offset += local.length;
    });

    const centralSize = centrals.reduce((sum, part) => sum + part.length, 0);
    const end = new Uint8Array(22);
    const ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    const out = new Uint8Array(offset + centralSize + 22);
    let pos = 0;
    locals.forEach((part) => { out.set(part, pos); pos += part.length; });
    centrals.forEach((part) => { out.set(part, pos); pos += part.length; });
    out.set(end, pos);
    return new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }

  function buildDocxXml(title, html) {
    const root = document.createElement('div');
    root.innerHTML = html;

    function esc(text) {
      return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function runProps(fmt) {
      const size = fmt.size || 22;
      let props = '<w:rFonts w:ascii="Aptos" w:hAnsi="Aptos" w:eastAsia="Microsoft YaHei"/>';
      props += `<w:sz w:val="${size}"/><w:szCs w:val="${size}"/>`;
      if (fmt.bold) props += '<w:b/><w:bCs/>';
      if (fmt.italic) props += '<w:i/><w:iCs/>';
      if (fmt.underline) props += '<w:u w:val="single"/>';
      if (fmt.strike) props += '<w:strike/>';
      if (fmt.color) props += `<w:color w:val="${fmt.color}"/>`;
      if (fmt.shading) props += `<w:shd w:val="clear" w:color="auto" w:fill="${fmt.shading}"/>`;
      return props;
    }

    function runText(text, fmt) {
      if (!text) return '';
      const parts = String(text).split('\n');
      let out = '';
      parts.forEach((part, index) => {
        if (index > 0) out += '<w:r><w:br/></w:r>';
        if (part) out += `<w:r><w:rPr>${runProps(fmt)}</w:rPr><w:t xml:space="preserve">${esc(part)}</w:t></w:r>`;
      });
      return out;
    }

    function inlineRuns(node, fmt) {
      if (node.nodeType === 3) return runText(node.textContent, fmt);
      if (node.nodeType !== 1) return '';
      const tag = node.tagName.toLowerCase();
      const next = Object.assign({}, fmt);
      if (tag === 'strong' || tag === 'b') next.bold = true;
      if (tag === 'em' || tag === 'i') next.italic = true;
      if (tag === 'u') next.underline = true;
      if (tag === 's' || tag === 'strike' || tag === 'del') next.strike = true;
      if (tag === 'mark') next.shading = 'FFF0B3';
      if (tag === 'br') return '<w:r><w:br/></w:r>';
      if (tag === 'a') {
        next.underline = true;
        next.color = '4F7DB3';
      }
      if (node.style && node.style.color) {
        const hex = colorToHex(node.style.color);
        if (hex) next.color = hex;
      }
      if (node.style && node.style.backgroundColor) {
        const hex = colorToHex(node.style.backgroundColor);
        if (hex) next.shading = hex;
      }
      let out = '';
      node.childNodes.forEach((child) => { out += inlineRuns(child, next); });
      return out;
    }

    function paragraph(runs, opts) {
      const o = opts || {};
      const pPr = `<w:spacing w:after="${o.after == null ? 150 : o.after}" w:line="${o.line || 340}" w:lineRule="auto"/>` +
        (o.indent ? `<w:ind w:left="${o.indent}"/>` : '') +
        (o.align ? `<w:jc w:val="${o.align}"/>` : '');
      return `<w:p><w:pPr>${pPr}</w:pPr>${runs || '<w:r><w:t/></w:r>'}</w:p>`;
    }

    const blocks = [paragraph(runText(title, { bold: true, size: 40, color: '3B2E4A' }), { after: 260, line: 320 })];

    Array.from(root.childNodes).forEach((node) => {
      if (node.nodeType === 3) {
        if (node.textContent.trim()) blocks.push(paragraph(runText(node.textContent, { size: 22 }), {}));
        return;
      }
      if (node.nodeType !== 1) return;
      const tag = node.tagName.toLowerCase();
      if (tag === 'p') {
        blocks.push(paragraph(inlineRuns(node, { size: 22 }), { after: 150, line: 360 }));
      } else if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
        const size = tag === 'h1' ? 36 : tag === 'h2' ? 30 : 26;
        blocks.push(paragraph(inlineRuns(node, { bold: true, size: size, color: '3B2E4A' }), { after: 190, line: 320 }));
      } else if (tag === 'blockquote') {
        blocks.push(paragraph(inlineRuns(node, { italic: true, size: 22, color: '655D78' }), { indent: 420, after: 180, line: 360 }));
      } else if (tag === 'ul' || tag === 'ol') {
        Array.from(node.children).forEach((li, index) => {
          const marker = tag === 'ol' ? `${index + 1}. ` : '•  ';
          blocks.push(paragraph(runText(marker, { size: 22, color: '8A5A72' }) + inlineRuns(li, { size: 22 }), { indent: 360, after: 70, line: 340 }));
        });
      } else if (tag === 'br') {
        blocks.push(paragraph('<w:r><w:br/></w:r>', { after: 60 }));
      } else {
        blocks.push(paragraph(inlineRuns(node, { size: 22 }), { after: 150, line: 360 }));
      }
    });

    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${blocks.join('')}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1247" w:right="1134" w:bottom="1247" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;
  }

  function buildDocx(title, html) {
    const documentXml = buildDocxXml(title, html);
    const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;
    const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;
    return zipStore([
      { name: '[Content_Types].xml', data: contentTypes },
      { name: '_rels/.rels', data: rels },
      { name: 'word/document.xml', data: documentXml }
    ]);
  }

  function printNote(title, html) {
    const printAccent = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '#2e8b7e';
    const printHtml = `<!DOCTYPE html><html lang="zh-CN"><head><meta charset="UTF-8"><title>${M.escapeHtml(title)}</title>
      <style>
        @page { margin: 20mm 18mm; }
        * { box-sizing: border-box; }
        body { color: #342c46; font-family: "PingFang SC", "Microsoft YaHei", sans-serif; font-size: 12pt; line-height: 1.8; }
        h1 { margin: 0 0 28px; font-size: 24pt; line-height: 1.3; letter-spacing: .01em; }
        h2 { margin: 24px 0 10px; font-size: 18pt; }
        h3 { margin: 20px 0 8px; font-size: 15pt; }
        p { margin: 0 0 12px; }
        blockquote { margin: 18px 0; padding: 10px 18px; border-left: 3px solid ${printAccent}; color: #5f6b66; background: #f3faf7; }
        blockquote p { margin: 0; }
        ul, ol { margin: 8px 0 14px; padding-left: 24px; }
        li { margin: 4px 0; }
        mark { background: #ffe9a8; }
        a { color: #4f7db3; }
        .meta { margin-bottom: 24px; color: #8f85a2; font-size: 9.5pt; }
        @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
      </style></head><body>
      <h1>${M.escapeHtml(title)}</h1>
      <div class="meta">Moenote · ${M.formatFullDate(new Date().toISOString())}</div>
      <div class="content">${html}</div>
      </body></html>`;
    const win = window.open('', '_blank');
    if (!win) {
      M.toast(M.t('exportPdfHint'), 'danger');
      return false;
    }
    win.document.open();
    win.document.write(printHtml);
    win.document.close();
    win.focus();
    window.setTimeout(() => { try { win.print(); } catch (err) { console.warn(err); } }, 360);
    return true;
  }

  function doExport(note) {
    const layer = $('#export-layer');
    const nameInput = $('#export-name');
    const rawName = (nameInput && nameInput.value.trim()) || note.title || M.t('untitled');
    const safeName = rawName.replace(/[\\/:*?"<>|]/g, '_').slice(0, 60);
    const title = note.title || M.t('untitled');

    if (exportFormat === 'md') {
      const content = htmlToMarkdown(title, note.content);
      downloadBlob(safeName + '.md', new Blob([content], { type: 'text/markdown;charset=utf-8' }));
    } else if (exportFormat === 'txt') {
      const content = title + '\n\n' + htmlToText(note.content) + '\n\n— Moenote';
      downloadBlob(safeName + '.txt', new Blob([content], { type: 'text/plain;charset=utf-8' }));
    } else if (exportFormat === 'docx') {
      downloadBlob(safeName + '.docx', buildDocx(title, note.content));
    } else if (exportFormat === 'pdf') {
      const ok = printNote(title, note.content);
      if (!ok) return;
    }
    closeExport();
    M.toast(M.t('exportDone', { name: safeName }));
  }

  function bind() {
    paintMeta();
    render();

    const search = $('#note-search');
    if (search) {
      search.addEventListener('input', () => {
        query = search.value;
        render();
      });
    }

    const filterToggle = $('#filter-toggle');
    const filterRow = $('#filter-row');
    if (filterToggle && filterRow) {
      filterToggle.addEventListener('click', () => {
        const open = filterRow.classList.toggle('is-open');
        filterToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
    }
    $$('.home-filter-row [data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        filter = btn.dataset.filter;
        $$('.home-filter-row [data-filter]').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        render();
      });
    });

    const action = $('#empty-action');
    if (action) {
      action.addEventListener('click', (event) => {
        if (action.dataset.mode !== 'clear') return;
        event.preventDefault();
        query = '';
        filter = 'all';
        if (search) search.value = '';
        $$('.home-filter-row [data-filter]').forEach((b) => {
          const active = b.dataset.filter === 'all';
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-pressed', active ? 'true' : 'false');
        });
        render();
      });
    }

    const list = $('#note-list');
    if (list) {
      let drag = null;
      let suppressClick = false;

      list.addEventListener('pointerdown', (event) => {
        const shell = event.target.closest('.swipe-shell');
        if (!shell) return;
        if (event.target.closest('[data-action], [data-grip]')) return;
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        const card = shell.querySelector('.note-card');
        shell.classList.add('is-dragging');
        drag = {
          shell,
          card,
          startX: event.clientX,
          startY: event.clientY,
          dx: 0,
          dragging: false,
          wasOpen: shell.classList.contains('is-open')
        };
        card.style.transition = 'none';
      });

      list.addEventListener('pointermove', (event) => {
        if (!drag) return;
        const dx = event.clientX - drag.startX;
        const dy = event.clientY - drag.startY;
        if (!drag.dragging) {
          if (Math.abs(dx) < 9 || Math.abs(dx) <= Math.abs(dy)) return;
          drag.dragging = true;
          closeAllSwipes(drag.shell);
        }
        drag.dx = dx;
        const base = drag.wasOpen ? -218 : 0;
        const next = Math.max(-230, Math.min(0, base + dx));
        drag.card.style.transform = `translateX(${next}px)`;
        if (event.cancelable) event.preventDefault();
      });

      const finishDrag = () => {
        if (!drag) return;
        const shell = drag.shell;
        const card = drag.card;
        shell.classList.remove('is-dragging');
        const moved = drag.dragging;
        const wasOpen = drag.wasOpen;
        const dx = drag.dx;
        card.style.transition = '';
        card.style.transform = '';
        if (moved) {
          if (dx < -58) shell.classList.add('is-open');
          else if (dx > 34) shell.classList.remove('is-open');
          else shell.classList.toggle('is-open', wasOpen);
          suppressClick = true;
          shell.dataset.swiped = '1';
          window.setTimeout(() => { shell.dataset.swiped = '0'; suppressClick = false; }, 320);
        }
        drag = null;
      };

      list.addEventListener('pointerup', finishDrag);
      list.addEventListener('pointercancel', finishDrag);

      list.addEventListener('click', async (event) => {
        const shell = event.target.closest('.swipe-shell');
        if (!shell) return;
        const note = M.getNote(shell.dataset.noteId);
        if (!note) return;

        if (event.target.closest('.note-card__link') && (suppressClick || shell.dataset.swiped === '1')) {
          event.preventDefault();
          return;
        }

        const grip = event.target.closest('[data-grip]');
        if (grip) {
          event.preventDefault();
          closeAllSwipes(shell);
          shell.classList.toggle('is-open');
          return;
        }

        const actionBtn = event.target.closest('[data-action]');
        if (!actionBtn) return;
        event.preventDefault();
        event.stopPropagation();
        const act = actionBtn.dataset.action;
        if (act === 'pin') await togglePin(note);
        else if (act === 'star') toggleFavorite(note);
        else if (act === 'export') openExport(note);
        else if (act === 'delete') await deleteNote(note);
      });
    }

    document.addEventListener('pointerdown', (event) => {
      if (!event.target.closest('.swipe-shell')) closeAllSwipes();
    });

    $$('.format-btn').forEach((btn) => {
      btn.addEventListener('click', () => setExportFormat(btn.dataset.format));
    });
    $$('[data-export-close]').forEach((el) => el.addEventListener('click', closeExport));
    const exportConfirm = $('#export-confirm');
    if (exportConfirm) {
      exportConfirm.addEventListener('click', () => {
        const note = M.getNote(exportNoteId);
        if (note) doExport(note);
      });
    }

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeAllSwipes();
    });
    document.addEventListener('moenote:settings', () => {
      paintMeta();
      render();
    });

    const previewPanel = new URLSearchParams(window.location.search).get('panel');
    if (previewPanel === 'export' && M.state.notes[0]) {
      window.setTimeout(() => openExport(M.state.notes[0]), 260);
    }
    if (previewPanel === 'swipe') {
      window.setTimeout(() => {
        const first = document.querySelector('.swipe-shell');
        if (first) first.classList.add('is-open');
      }, 260);
    }
  }

  document.addEventListener('DOMContentLoaded', bind);
})();
