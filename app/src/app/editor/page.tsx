"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useStore } from "@/lib/store";
import { Icon } from "@/components/Icon";
import { stripHtml, wordCount } from "@/lib/utils";

const FONT_OPTIONS = [
  { value: "", label: "系统字体" },
  { value: "'PingFang SC','Microsoft YaHei',sans-serif", label: "黑体" },
  { value: "'Songti SC','Noto Serif SC',serif", label: "宋体" },
  { value: "'Yuanti SC','Hiragino Maru Gothic ProN',sans-serif", label: "圆体" },
  { value: "'Kaiti SC','STKaiti',serif", label: "楷体" },
];

function EditorScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const id = params.get("id") || "";
  const { state, saveNote, toast } = useStore();
  const note = id ? state.notes.find((item) => item.id === id) : undefined;
  const [title, setTitle] = useState(note?.title || "");
  const [content, setContent] = useState(note?.content || "");
  const [saving, setSaving] = useState(false);
  const editorRef = useRef<HTMLDivElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!note || !editorRef.current) return;
    editorRef.current.innerHTML = note.content;
    editorRef.current.classList.toggle("is-empty", !stripHtml(note.content).trim());
    setTitle(note.title);
    setContent(note.content);
  }, [note?.id]);

  useEffect(() => {
    document.title = `${note ? "编辑笔记" : "新笔记"} · 萌记 Moenote`;
  }, [note]);

  const count = useMemo(() => wordCount(content), [content]);

  const syncContent = () => {
    const html = editorRef.current?.innerHTML || "";
    setContent(html);
    editorRef.current?.classList.toggle("is-empty", !stripHtml(html).trim());
  };

  const focusEditor = () => {
    editorRef.current?.focus();
  };

  const exec = (command: string, value?: string) => {
    focusEditor();
    document.execCommand(command, false, value);
    syncContent();
  };

  const block = (tag: string) => {
    focusEditor();
    document.execCommand("formatBlock", false, tag.startsWith("<") ? tag : `<${tag}>`);
    syncContent();
  };

  const handleSave = () => {
    const clean = stripHtml(content).trim();
    if (!title.trim()) {
      toast("给笔记起个标题吧", "danger");
      return;
    }
    if (!clean) {
      toast("正文还是空的，写一点再保存吧", "danger");
      return;
    }
    setSaving(true);
    const savedId = saveNote({ id: id || undefined, title, content, pinned: note?.pinned, favoriteIds: note?.favoriteIds });
    toast("笔记已保存", "success");
    router.push(`/note?id=${savedId}`);
  };

  const insertImage = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      focusEditor();
      document.execCommand("insertImage", false, String(reader.result));
      syncContent();
    };
    reader.readAsDataURL(file);
  };

  const fmtButton = (cmd: string, icon: string, label: string, text?: string) => (
    <button
      className="fmt-btn"
      type="button"
      title={label}
      aria-label={label}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => exec(cmd)}
      key={cmd}
    >
      {text ? <span className="fmt-btn--text">{text}</span> : <Icon name={icon} />}
    </button>
  );

  return (
    <>
      <main className="app-main editor-main">
        <div className="editor-bar">
          <button className="editor-back" type="button" onClick={() => router.push("/")} aria-label="返回">
            <Icon name="arrow-left" />
          </button>
          <div className="editor-title-wrap">
            <input
              className="editor-title"
              id="note-title"
              type="text"
              maxLength={80}
              placeholder="给这篇笔记起个名字…"
              aria-label="笔记标题"
              autoComplete="off"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
          <button className="btn btn-primary editor-save" type="button" onClick={handleSave} disabled={saving}>
            <Icon name="save" className="icon--sm" />
            <span>{saving ? "保存中" : "保存"}</span>
          </button>
        </div>

        <div className="editor-meta">
          <span>{new Date().toLocaleDateString("zh-CN", { year: "numeric", month: "long", day: "numeric" })}</span>
          <span className="dot" />
          <span>{count} 字</span>
          <span className="editor-meta__local"><Icon name="lock" /><span>仅保存在本机</span></span>
        </div>

        <div className="editor-paper-wrap">
          <span className="editor-tape" aria-hidden="true" />
          <div
            className="editor-paper is-empty"
            id="editor-content"
            ref={editorRef}
            contentEditable
            role="textbox"
            aria-multiline="true"
            aria-label="在这里写下此刻的心情…"
            data-placeholder="在这里写下此刻的心情…"
            spellCheck={false}
            onInput={syncContent}
          />
        </div>

        <p className="editor-tip">
          <Icon name="sparkles" />
          <span>支持粗体、颜色、对齐、列表、引用、代码块与图片</span>
        </p>
      </main>

      <div className="format-dock" role="toolbar" aria-label="文字格式">
        <div className="format-row">
          <select
            className="format-select format-select--font"
            aria-label="字体"
            onChange={(event) => exec("fontName", event.target.value)}
            defaultValue=""
          >
            {FONT_OPTIONS.map((font) => <option value={font.value} key={font.label}>{font.label}</option>)}
          </select>
          <select className="format-select format-select--size" aria-label="字号" defaultValue="4" onChange={(event) => exec("fontSize", event.target.value)}>
            <option value="2">14</option>
            <option value="3">16</option>
            <option value="4">18</option>
            <option value="5">22</option>
            <option value="6">28</option>
          </select>
          <span className="fmt-sep" aria-hidden="true" />
          {fmtButton("bold", "bold", "加粗")}
          {fmtButton("italic", "italic", "斜体")}
          {fmtButton("underline", "underline", "下划线")}
          {fmtButton("strikeThrough", "strike", "删除线")}
        </div>

        <div className="format-row">
          <label className="fmt-color" title="文字颜色" style={{ ["--swatch" as string]: "#2e8b7e" }}>
            <Icon name="palette" />
            <input type="color" defaultValue="#2e8b7e" aria-label="文字颜色" onChange={(event) => exec("foreColor", event.target.value)} />
          </label>
          <label className="fmt-color" title="高亮颜色" style={{ ["--swatch" as string]: "#ffdf88" }}>
            <Icon name="highlight" />
            <input type="color" defaultValue="#ffdf88" aria-label="高亮颜色" onChange={(event) => exec("hiliteColor", event.target.value)} />
          </label>
          <span className="fmt-sep" aria-hidden="true" />
          {fmtButton("justifyLeft", "align-left", "左对齐")}
          {fmtButton("justifyCenter", "align-center", "居中")}
          {fmtButton("justifyRight", "align-right", "右对齐")}
          {fmtButton("justifyFull", "align-left", "两端对齐")}
          <span className="fmt-sep" aria-hidden="true" />
          {fmtButton("insertUnorderedList", "list-ul", "项目符号")}
          {fmtButton("insertOrderedList", "list-ol", "编号列表")}
          <button className="fmt-btn" type="button" title="引用" aria-label="引用" onMouseDown={(e) => e.preventDefault()} onClick={() => block("blockquote")}><Icon name="quote" /></button>
          <button className="fmt-btn" type="button" title="代码块" aria-label="代码块" onMouseDown={(e) => e.preventDefault()} onClick={() => block("pre")}><Icon name="code" /></button>
          <button className="fmt-btn" type="button" title="小标题" aria-label="小标题" onMouseDown={(e) => e.preventDefault()} onClick={() => block("h2")}><span className="fmt-btn--text">H</span></button>
          <span className="fmt-sep" aria-hidden="true" />
          <button
            className="fmt-btn"
            type="button"
            title="插入链接"
            aria-label="插入链接"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              const url = window.prompt("链接地址");
              if (url) exec("createLink", url);
            }}
          >
            <Icon name="link" />
          </button>
          <button className="fmt-btn" type="button" title="插入图片" aria-label="插入图片" onMouseDown={(e) => e.preventDefault()} onClick={() => imageInputRef.current?.click()}>
            <Icon name="image" />
          </button>
          <span className="fmt-sep" aria-hidden="true" />
          {fmtButton("superscript", "", "上标", "x²")}
          {fmtButton("subscript", "", "下标", "x₂")}
          {fmtButton("indent", "chevron-right", "增加缩进")}
          {fmtButton("outdent", "chevron-left", "减少缩进")}
          <button className="fmt-btn" type="button" title="分割线" aria-label="分割线" onMouseDown={(e) => e.preventDefault()} onClick={() => exec("insertHorizontalRule")}><span className="fmt-btn--text">—</span></button>
          {fmtButton("removeFormat", "x", "清除格式")}
          <span className="fmt-sep" aria-hidden="true" />
          {fmtButton("undo", "arrow-left", "撤销")}
          {fmtButton("redo", "arrow-left", "重做")}
        </div>
      </div>

      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) insertImage(file);
          event.target.value = "";
        }}
      />
    </>
  );
}

export default function EditorPage() {
  return (
    <Suspense fallback={<main className="app-main editor-main" />}>
      <EditorScreen />
    </Suspense>
  );
}
