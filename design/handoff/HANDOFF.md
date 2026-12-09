# 交接：design → Next.js（App Router，TypeScript）

> 给写代码的模型看：照这份把设计稿做成真页面。设计稿就是源码——每屏一个 HTML，样式在 tokens.css 等样式表里；元素上的行内 `style="…"` 多半是用户在工作台里手调的，值以它为准（做成组件时并进组件的样式）。先读源文件（现在的，别照你之前写过的内容），截图只用来对照，别凭截图猜数值。

## 做什么

- 设计目录：`D:\萌记-Moenote\design`（9 屏，app 412×915）
- 响应式设备（CSS px）：412x915。同一屏适配所选设备，逐个检查滚动、换行和导航。
- 做到：`D:\萌记-Moenote\app`（新建项目：`npx create-next-app@latest app --ts --app --use-npm`，在 `D:\萌记-Moenote` 里跑）
- 框架：Next.js（App Router，TypeScript）
- 生成时间：2026-12-07 21:01（UTC+8）

## 屏幕和路由

| 屏 | 设计文件 | 建议路由 | 截图（handoff/shots/） | 跳到 |
| --- | --- | --- | --- | --- |
| 笔记 · 萌记 Moenote | home.html | `/` | home-1.jpg、home-2.jpg | settings、favorites、files、reminders、schedule、sync、editor、note |
| 新笔记 · 萌记 Moenote | editor.html | `/editor` | editor-1.jpg、editor-2.jpg | settings、home、favorites、files、reminders、schedule、sync |
| 在代代木公园捡到一枚春天 · 萌记 Moenote | note.html | `/note` | note-1.jpg、note-2.jpg | settings、home、favorites、files、reminders、schedule、sync、editor |
| 收藏 · 萌记 Moenote | favorites.html | `/favorites` | favorites-1.jpg、favorites-2.jpg | settings、home、files、reminders、schedule、sync、note |
| 提醒事项 · 萌记 Moenote | reminders.html | `/reminders` | reminders-1.jpg | settings、home、favorites、files、schedule、sync |
| 日程表 · 萌记 Moenote | schedule.html | `/schedule` | schedule-1.jpg、schedule-2.jpg | settings、home、favorites、files、reminders、sync |
| 文件 · 萌记 Moenote | files.html | `/files` | files-1.jpg | settings、home、favorites、reminders、schedule、sync |
| 跨设备同步 · 萌记 Moenote | sync.html | `/sync` | sync-1.jpg、sync-2.jpg | settings、home、favorites、files、reminders、schedule |
| 设置 · 萌记 Moenote | settings.html | `/settings` | settings-1.jpg、settings-2.jpg、settings-3.jpg | home、favorites、files、reminders、schedule、sync |

## 设计变量

`tokens.css` 里 63 个变量（颜色 21 个：`--ink: #2f3533`、`--ink-soft: #45504c`、`--muted: #68736e`、`--faint: #7b8681`、`--ink-inverse: #fffaf2`、`--primary: #2e8b7e`、`--primary-deep: #1c5d53`、`--primary-soft: rgba(46, 139, 126, 0.15)`、`--primary-softer: rgba(46, 139, 126, 0.08)`、`--accent: #e2a45d` …）。

- 把 tokens.css 原样放进项目的全局样式（如 `src/styles/tokens.css`）并在入口引入；组件样式里一律用 `var(--…)`，别写死色值、字号。
- 别的样式表：`app.css`（公共样式，拆进对应组件或全局样式）

## 几屏共用的部分（做成组件）

- `.app-main`：9 屏都有（home、editor、note、favorites、reminders、schedule、files、sync、settings）→ `AppMain` 组件
- `.app-topbar`：9 屏都有（home、editor、note、favorites、reminders、schedule、files、sync、settings）→ `AppTopbar` 组件
- `.avatar-btn`：9 屏都有（home、editor、note、favorites、reminders、schedule、files、sync、settings）→ `AvatarBtn` 组件
- `.brand`：9 屏都有（home、editor、note、favorites、reminders、schedule、files、sync、settings）→ `Brand` 组件
- `.btn`：9 屏都有（home、editor、note、favorites、reminders、schedule、files、sync、settings）→ `Btn` 组件
- `.drawer`：9 屏都有（home、editor、note、favorites、reminders、schedule、files、sync、settings）→ `Drawer` 组件
- `.overview-btn`：9 屏都有（home、editor、note、favorites、reminders、schedule、files、sync、settings）→ `OverviewBtn` 组件
- `.overview-card`：9 屏都有（home、editor、note、favorites、reminders、schedule、files、sync、settings）→ `OverviewCard` 组件
- `.overview-layer`：9 屏都有（home、editor、note、favorites、reminders、schedule、files、sync、settings）→ `OverviewLayer` 组件
- `.overview-scrim`：9 屏都有（home、editor、note、favorites、reminders、schedule、files、sync、settings）→ `OverviewScrim` 组件
- `.overview-stat`：9 屏都有（home、editor、note、favorites、reminders、schedule、files、sync、settings）→ `OverviewStat` 组件
- `.overview-stats`：9 屏都有（home、editor、note、favorites、reminders、schedule、files、sync、settings）→ `OverviewStats` 组件
- `.scene`：9 屏都有（home、editor、note、favorites、reminders、schedule、files、sync、settings）→ `Scene` 组件
- `.statusbar`：9 屏都有（home、editor、note、favorites、reminders、schedule、files、sync、settings）→ `Statusbar` 组件
- `icons.svg`：68 个图标（<symbol id>）→ 一个 `Icon` 组件按 id 取，或拆成单个 SVG 组件

## 组件

- 每个组件实现为一个代码文件，多个路由引用同一个组件文件，别每屏复制。

### Drawer

- 设计文件 `components/drawer.html` → 组件文件 `components/Drawer.tsx`
- 参数 无
- 插槽 无
- `data-status` 无
- `data-variant` 无
- 用在 `home.html`、`editor.html`、`note.html`、`favorites.html`、`reminders.html`、`schedule.html`、`files.html`、`sync.html`、`settings.html`
- 读取 mock 字段 无

### Topbar

- 设计文件 `components/topbar.html` → 组件文件 `components/Topbar.tsx`
- 参数 无
- 插槽 无
- `data-status` 无
- `data-variant` 无
- 用在 `home.html`、`editor.html`、`note.html`、`favorites.html`、`reminders.html`、`schedule.html`、`files.html`、`sync.html`、`settings.html`
- 读取 mock 字段 无

## 交互和状态

- home.html：2 个输入控件（做成受控组件、加校验和出错状态）
- editor.html：6 个输入控件（做成受控组件、加校验和出错状态）
- favorites.html：1 个输入控件（做成受控组件、加校验和出错状态）
- reminders.html：4 个输入控件（做成受控组件、加校验和出错状态）
- schedule.html：2 个输入控件（做成受控组件、加校验和出错状态）
- files.html：1 个输入控件（做成受控组件、加校验和出错状态）
- sync.html：1 个输入控件（做成受控组件、加校验和出错状态）
- settings.html：11 个输入控件（做成受控组件、加校验和出错状态）
- 写了 `data-back` 的返回按钮：做成「返回上一页」（router.back() / navigation.goBack()），没有上一页时才去它写的 href。
- 悬停 / 聚焦 / 按下的样式 58 处：照搬，别丢。
- 有深色样式：项目里也要能切（跟系统，或 `<html data-theme="dark">`）。

## 图片和字体

- `assets/main-bg.jpg`、`assets/mascot.svg`、`assets/moe-avatar.jpg`、`assets/moe-drawer.jpg`、`assets/scene.svg`、`assets/writing-bg.jpg`、`dsh-fonts/zcool-kuaile.woff2`：照原样复制进项目的静态资源目录（public/ 或 src/assets/）
- `dsh-fonts/` 里的 1 款是设计台字体库的字体（SIL OFL 1.1，可商用；中文只裁了常用 6763 字的网页版）：先照原样接上（样式里的 @font-face 跟着搬，路径按新位置改），提醒用户上线前可以换官方完整版：站酷快乐体（https://fonts.google.com/specimen/ZCOOL+KuaiLe）。

## 做法和验收

1. 搭骨架：新建项目 `npx create-next-app@latest app --ts --app --use-npm`，装好依赖；把 tokens.css（和公共样式表）搬进去。
2. 一屏一个页面，路由照上面的表；先抽几屏共用的组件，再拼页面。
3. 结构、文案、数字、图标照设计稿的 HTML 搬；class 名可以改成项目的习惯，样式值（间距、字号、颜色、圆角、阴影）一律用设计变量。
4. 每做完一屏：把开发服务器跑起来，调 `compare_design`（screen 填设计文件名，url 填这一屏在开发服务器上的地址），照差异图把不一样的地方改掉，直到差异在 3% 以内，或者剩下的差别说得出理由（比如真实数据、系统字体）。
5. 全部做完：每屏再对一遍；告诉用户做了哪些页面、怎么跑起来（命令和地址）、还有哪里和设计稿不一样。

别做：改设计（配色、文案、布局）、加设计稿里没有的功能、引入新的 UI 组件库（项目已经在用的除外）。
