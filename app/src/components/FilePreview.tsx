"use client";

import React, { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import { useI18n } from "@/lib/useI18n";
import type { FileItem } from "@/lib/types";

interface PreviewSource {
  file: FileItem;
  blob?: Blob;
  dataUrl?: string;
}

interface FilePreviewProps {
  source: PreviewSource;
  onClose: () => void;
}

interface EpubChapter {
  title: string;
  text: string;
}

function extensionOf(name: string) {
  return (name.split(".").pop() || "").toLowerCase();
}

async function resolveBlob(source: PreviewSource): Promise<Blob> {
  if (source.blob) return source.blob;
  if (source.dataUrl) {
    const response = await fetch(source.dataUrl);
    return response.blob();
  }
  throw new Error("找不到这个文件的内容");
}

function resolvePath(base: string, href: string) {
  const parts = `${base}${href}`.split("/");
  const stack: string[] = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") stack.pop();
    else stack.push(part);
  }
  return stack.join("/");
}

async function readEpub(buffer: ArrayBuffer): Promise<EpubChapter[]> {
  const JSZipModule = (await import("jszip")) as unknown as {
    default?: typeof import("jszip");
    loadAsync?: typeof import("jszip").loadAsync;
  };
  const JSZip = JSZipModule.default || JSZipModule;
  const zip = await (JSZip as typeof import("jszip")).loadAsync(buffer);
  const containerXml = await zip.file("META-INF/container.xml")?.async("text");
  if (!containerXml) throw new Error("EPUB 缺少 container.xml");
  const container = new DOMParser().parseFromString(containerXml, "application/xml");
  const rootfile = container.getElementsByTagNameNS("*", "rootfile")[0];
  const opfPath = rootfile?.getAttribute("full-path");
  if (!opfPath) throw new Error("EPUB 缺少 OPF 文件");
  const opfText = await zip.file(opfPath)?.async("text");
  if (!opfText) throw new Error("无法读取 EPUB 目录");
  const opf = new DOMParser().parseFromString(opfText, "application/xml");
  const items = Array.from(opf.getElementsByTagNameNS("*", "item"));
  const spine = Array.from(opf.getElementsByTagNameNS("*", "itemref"));
  const baseDir = opfPath.includes("/") ? opfPath.slice(0, opfPath.lastIndexOf("/") + 1) : "";
  const chapters: EpubChapter[] = [];
  for (const ref of spine.slice(0, 16)) {
    const idref = ref.getAttribute("idref");
    const item = items.find((entry) => entry.getAttribute("id") === idref);
    const href = item?.getAttribute("href");
    if (!href) continue;
    const path = resolvePath(baseDir, href);
    const file = zip.file(path) || zip.file(decodeURIComponent(path));
    if (!file) continue;
    const html = await file.async("text");
    const parsed = new DOMParser().parseFromString(html, "text/html");
    const title = parsed.querySelector("title")?.textContent?.trim()
      || parsed.querySelector("h1,h2,h3")?.textContent?.trim()
      || `Section ${chapters.length + 1}`;
    const text = (parsed.body?.textContent || "")
      .replace(/\s+/g, " ")
      .replace(/([。！？!?])/g, "$1\n")
      .trim();
    if (text) chapters.push({ title, text });
  }
  if (!chapters.length) throw new Error("这个 EPUB 里没有可读取的章节");
  return chapters;
}

export function FilePreview({ source, onClose }: FilePreviewProps) {
  const { file } = source;
  const { t } = useI18n();
  const ext = extensionOf(file.name);
  const kind = file.type;
  const pdfRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [html, setHtml] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [chapters, setChapters] = useState<EpubChapter[]>([]);
  const [pdfPages, setPdfPages] = useState(0);
  const [pdfNote, setPdfNote] = useState("");

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let alive = true;
    let objectUrl = "";
    let pdfTask: { destroy: () => Promise<void> } | null = null;
    let pdfContainer: HTMLDivElement | null = null;

    async function load() {
      try {
        const blob = await resolveBlob(source);
        if (!alive) return;
        if (kind === "image") {
          objectUrl = URL.createObjectURL(blob);
          setImageUrl(objectUrl);
          setStatus("ready");
          return;
        }

        if (kind === "txt" || kind === "md") {
          const content = await blob.text();
          if (!alive) return;
          if (kind === "md") {
            const markedModule = (await import("marked")) as unknown as {
              marked?: { parse: (value: string) => string | Promise<string> };
              parse?: (value: string) => string | Promise<string>;
            };
            const parse = markedModule.marked?.parse || markedModule.parse;
            if (!parse) throw new Error("Markdown 渲染器没有加载成功");
            setHtml(await parse(content));
          } else {
            setText(content);
          }
          setStatus("ready");
          return;
        }

        if (kind === "pdf") {
          pdfContainer = pdfRef.current;
          if (!pdfContainer) throw new Error("PDF 预览区域没有准备好");
          pdfContainer.innerHTML = "";
          const pdfjs = (await import("pdfjs-dist/legacy/build/pdf.mjs")) as unknown as {
            GlobalWorkerOptions: { workerSrc: string };
            getDocument: (options: { data: Uint8Array }) => { promise: Promise<{ numPages: number; getPage: (n: number) => Promise<any>; destroy: () => Promise<void> }> };
          };
          pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
          const task = pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) });
          pdfTask = task as unknown as { destroy: () => Promise<void> };
          const doc = await task.promise;
          if (!alive) return;
          setPdfPages(doc.numPages);
          const limit = Math.min(doc.numPages, 24);
          for (let pageNumber = 1; pageNumber <= limit; pageNumber += 1) {
            if (!alive) break;
            const page = await doc.getPage(pageNumber);
            const viewport = page.getViewport({ scale: 1.5 });
            const canvas = document.createElement("canvas");
            canvas.width = Math.floor(viewport.width);
            canvas.height = Math.floor(viewport.height);
            canvas.className = "file-preview__pdf-page";
            pdfContainer.appendChild(canvas);
            const context = canvas.getContext("2d");
            if (!context) continue;
            await page.render({ canvasContext: context, viewport }).promise;
          }
          if (alive) {
            if (doc.numPages > limit) setPdfNote(t("共 {total} 页，预览前 {limit} 页", { total: doc.numPages, limit }));
            setStatus("ready");
          }
          return;
        }

        if (kind === "doc") {
          if (ext === "doc") {
            throw new Error("旧版 .doc 暂不支持直接预览，请另存为 .docx 后再导入");
          }
          const mammothModule = (await import("mammoth")) as unknown as {
            default?: { convertToHtml: (input: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }> };
            convertToHtml?: (input: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
          };
          const mammoth = mammothModule.default || mammothModule;
          if (!mammoth.convertToHtml) throw new Error("Word 预览器没有加载成功");
          const result = await mammoth.convertToHtml({ arrayBuffer: await blob.arrayBuffer() });
          if (!alive) return;
          setHtml(result.value);
          setStatus("ready");
          return;
        }

        if (kind === "epub") {
          const parsed = await readEpub(await blob.arrayBuffer());
          if (!alive) return;
          setChapters(parsed);
          setStatus("ready");
          return;
        }

        throw new Error("暂不支持打开该文件");
      } catch (reason) {
        if (!alive) return;
        setError(t(reason instanceof Error ? reason.message : "文件预览失败"));
        setStatus("error");
      }
    }

    void load();
    return () => {
      alive = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      if (pdfTask && typeof pdfTask.destroy === "function") {
        void pdfTask.destroy();
      }
      if (pdfContainer) pdfContainer.innerHTML = "";
    };
  }, [source, kind, ext]);

  const isMarkdown = kind === "md";

  return (
    <div className="file-preview" role="dialog" aria-modal="true" aria-label={t("预览 {name}", { name: file.name })}>
      <header className="file-preview__head">
        <button className="file-preview__close" type="button" onClick={onClose} aria-label={t("关闭预览")}>
          <Icon name="x" />
        </button>
        <div className="file-preview__title">
          <p className="file-preview__kicker">{t("PREVIEW")}</p>
          <h2>{file.name}</h2>
        </div>
        <span className="file-preview__size">{file.size}</span>
      </header>

      <div className="file-preview__body">
        {status === "loading" ? (
          <div className="file-preview__loading"><span className="spinner" /><p>{t("正在打开文件…")}</p></div>
        ) : null}
        {status === "error" ? (
          <div className="file-preview__error">
            <span className="file-preview__error-icon"><Icon name="file" /></span>
            <h3>{t("暂时打不开这个文件")}</h3>
            <p>{error}</p>
          </div>
        ) : null}
        {status === "ready" && kind === "image" && imageUrl ? (
          <img className="file-preview__image" src={imageUrl} alt={file.name} />
        ) : null}
        {status === "ready" && kind === "txt" ? <pre className="file-preview__text">{text}</pre> : null}
        {status === "ready" && isMarkdown ? (
          <article className="file-preview__markdown" dangerouslySetInnerHTML={{ __html: html }} />
        ) : null}
        {status === "ready" && kind === "doc" && ext === "docx" ? (
          <article className="file-preview__docx" dangerouslySetInnerHTML={{ __html: html }} />
        ) : null}
        {status === "ready" && kind === "epub" ? (
          <article className="file-preview__epub">
            {chapters.map((chapter, index) => (
              <section key={`${chapter.title}-${index}`}>
                <h3>{chapter.title}</h3>
                <p>{chapter.text}</p>
              </section>
            ))}
          </article>
        ) : null}
        {kind === "pdf" ? (
          <div className="file-preview__pdf-wrap">
            <div className="file-preview__pdf" ref={pdfRef} />
            {pdfPages > 24 ? <p className="file-preview__pdf-note">{pdfNote}</p> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
