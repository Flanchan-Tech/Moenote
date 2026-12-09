function colorToHex(value: string | null): string | null {
  if (!value) return null;
  if (/^#[0-9a-f]{3,8}$/i.test(value)) {
    let hex = value.slice(1);
    if (hex.length === 3) hex = hex.split("").map((char) => char + char).join("");
    return hex.slice(0, 6).toUpperCase();
  }
  const nums = value.match(/\d+/g);
  if (!nums || nums.length < 3) return null;
  return nums.slice(0, 3).map((n) => Math.min(255, Number(n)).toString(16).padStart(2, "0")).join("").toUpperCase();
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

function crc32(bytes: Uint8Array) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function zipStore(files: { name: string; data: string }[]) {
  const encoder = new TextEncoder();
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;

  files.forEach((file) => {
    const name = encoder.encode(file.name);
    const data = encoder.encode(file.data);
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
  return new Blob([out], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" });
}

interface RunFormat {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
  color?: string;
  shading?: string;
  size?: number;
}

function buildDocumentXml(title: string, html: string) {
  const root = document.createElement("div");
  root.innerHTML = html;

  const esc = (text: string) =>
    String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

  function runProps(format: RunFormat) {
    const size = format.size || 22;
    let props = '<w:rFonts w:ascii="Aptos" w:hAnsi="Aptos" w:eastAsia="Microsoft YaHei"/>';
    props += `<w:sz w:val="${size}"/><w:szCs w:val="${size}"/>`;
    if (format.bold) props += "<w:b/><w:bCs/>";
    if (format.italic) props += "<w:i/><w:iCs/>";
    if (format.underline) props += '<w:u w:val="single"/>';
    if (format.strike) props += "<w:strike/>";
    if (format.color) props += `<w:color w:val="${format.color}"/>`;
    if (format.shading) props += `<w:shd w:val="clear" w:color="auto" w:fill="${format.shading}"/>`;
    return props;
  }

  function runText(text: string, format: RunFormat) {
    if (!text) return "";
    const parts = String(text).split("\n");
    let out = "";
    parts.forEach((part, index) => {
      if (index > 0) out += "<w:r><w:br/></w:r>";
      if (part) out += `<w:r><w:rPr>${runProps(format)}</w:rPr><w:t xml:space="preserve">${esc(part)}</w:t></w:r>`;
    });
    return out;
  }

  function inlineRuns(node: Node, format: RunFormat): string {
    if (node.nodeType === 3) return runText(node.textContent || "", format);
    if (node.nodeType !== 1) return "";
    const element = node as HTMLElement;
    const tag = element.tagName.toLowerCase();
    const next: RunFormat = { ...format };
    if (tag === "strong" || tag === "b") next.bold = true;
    if (tag === "em" || tag === "i") next.italic = true;
    if (tag === "u") next.underline = true;
    if (tag === "s" || tag === "strike" || tag === "del") next.strike = true;
    if (tag === "mark") next.shading = "FFF0B3";
    if (tag === "br") return "<w:r><w:br/></w:r>";
    if (tag === "a") {
      next.underline = true;
      next.color = "4F7DB3";
    }
    if (element.style?.color) {
      const hex = colorToHex(element.style.color);
      if (hex) next.color = hex;
    }
    if (element.style?.backgroundColor) {
      const hex = colorToHex(element.style.backgroundColor);
      if (hex) next.shading = hex;
    }
    let out = "";
    element.childNodes.forEach((child) => { out += inlineRuns(child, next); });
    return out;
  }

  function paragraph(runs: string, opts: { after?: number; line?: number; indent?: number; align?: string } = {}) {
    const pPr = `<w:spacing w:after="${opts.after == null ? 150 : opts.after}" w:line="${opts.line || 340}" w:lineRule="auto"/>` +
      (opts.indent ? `<w:ind w:left="${opts.indent}"/>` : "") +
      (opts.align ? `<w:jc w:val="${opts.align}"/>` : "");
    return `<w:p><w:pPr>${pPr}</w:pPr>${runs || "<w:r><w:t/></w:r>"}</w:p>`;
  }

  const blocks = [paragraph(runText(title, { bold: true, size: 40, color: "3B2E4A" }), { after: 260, line: 320 })];

  Array.from(root.childNodes).forEach((node) => {
    if (node.nodeType === 3) {
      const text = node.textContent || "";
      if (text.trim()) blocks.push(paragraph(runText(text, { size: 22 }), {}));
      return;
    }
    if (node.nodeType !== 1) return;
    const element = node as HTMLElement;
    const tag = element.tagName.toLowerCase();
    if (tag === "p") {
      blocks.push(paragraph(inlineRuns(element, { size: 22 }), { after: 150, line: 360 }));
    } else if (tag === "h1" || tag === "h2" || tag === "h3") {
      const size = tag === "h1" ? 36 : tag === "h2" ? 30 : 26;
      blocks.push(paragraph(inlineRuns(element, { bold: true, size, color: "3B2E4A" }), { after: 190, line: 320 }));
    } else if (tag === "blockquote") {
      blocks.push(paragraph(inlineRuns(element, { italic: true, size: 22, color: "655D78" }), { indent: 420, after: 180, line: 360 }));
    } else if (tag === "ul" || tag === "ol") {
      Array.from(element.children).forEach((li, index) => {
        const marker = tag === "ol" ? `${index + 1}. ` : "•  ";
        blocks.push(paragraph(runText(marker, { size: 22, color: "8A5A72" }) + inlineRuns(li, { size: 22 }), { indent: 360, after: 70, line: 340 }));
      });
    } else if (tag === "br") {
      blocks.push(paragraph("<w:r><w:br/></w:r>", { after: 60 }));
    } else {
      blocks.push(paragraph(inlineRuns(element, { size: 22 }), { after: 150, line: 360 }));
    }
  });

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${blocks.join("")}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1247" w:right="1134" w:bottom="1247" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;
}

export function buildDocx(title: string, html: string) {
  const documentXml = buildDocumentXml(title, html);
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
    { name: "[Content_Types].xml", data: contentTypes },
    { name: "_rels/.rels", data: rels },
    { name: "word/document.xml", data: documentXml },
  ]);
}
