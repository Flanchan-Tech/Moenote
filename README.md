# 萌记 Moenote

日系二次元 · 看板娘主题 · 磨玻璃 UI · 本地优先的笔记与备忘应用。当前版本 1.4.8。

Moenote 由一个可交互的 Next.js Web App、9 屏高保真设计稿，以及一个独立 Android WebView 壳组成。数据默认只保存在本机，不依赖账号或云端。

仓库：<https://github.com/Flianchan-Tech/Moenote>

![首页](docs/screenshots/home.jpg)

## 功能

- **笔记**：搜索、筛选、置顶、收藏、导出 Markdown / TXT / DOCX / 打印 PDF、自定义撤销重做、阅读模式
- **总览**：真实字数、收藏夹数、提醒数、使用天数和首次使用日期
- **收藏夹**：新建、编辑、删除、颜色、展开收起、按收藏夹筛选
- **提醒事项**：便签式提醒、时间、颜色、静音标记（当前版本为 App 内提醒，尚未接入系统通知）
- **日程表**：月历、本周四时段日程、每周循环、真实天气、明日天气（最高 / 最低温）
- **文件**：导入图片、TXT、Markdown、PDF、DOCX、EPUB；图片 / 文本 / Markdown / PDF / DOCX / EPUB 预览；按全部 / 文档 / 电子书 / 图片筛选；只在萌记内删除副本，不修改手机源文件
- **存储**：原生读取手机总空间与萌记占用，并拆分文件、笔记占用
- **天气**：Open-Meteo、wttr.in、OpenWeatherMap、和风天气四种提供商；城市自由输入、手机定位、温度单位切换、缓存
- **主题**：看板娘 / 夜樱 / 晨雾 / 自定义四张主题图；主题色、深色模式、磨玻璃强度、个人签名
- **语言**：简体中文 / English / 日本語；主界面、对话框、空状态、日期和主要同步流程已接入，切换后立即生效并记住选择
- **同步**：
  - Android 原生：同一 Wi-Fi 下 UDP 自动发现 + TCP 直连，以及 App 内蓝牙 RFCOMM 直连
  - Web / PWA：同一局域网里的萌记服务 + 6 位房间码；另有系统分享同步包兜底
- **Android**：真实沉浸式状态栏、系统返回键 / 手势、文件选择、存储读取、定位、蓝牙、局域网

| 侧滑栏 | 个人资料 |
| --- | --- |
| ![侧滑栏](docs/screenshots/drawer.jpg) | ![个人资料](docs/screenshots/settings.jpg) |

| English 首页 | 日本語 设置 |
| --- | --- |
| ![English home](docs/screenshots/home-en.png) | ![日本語 settings](docs/screenshots/settings-ja.png) |

![日程表天气与明日预报](docs/screenshots/schedule-weather.png)

## 目录

```text
.
├── app/                 Next.js 16 + React 19 + TypeScript 应用
│   ├── src/app/         9 个页面与 API 路由
│   ├── src/components/  通用组件
│   ├── src/lib/         状态、同步、天气、文件、工具
│   └── public/          本地图片、字体、PDF.js worker
├── android-shell/       Android WebView 壳（Java，无 Gradle）
│   ├── src/             MainActivity、LAN、蓝牙、存储桥
│   ├── res/             图标与资源
│   └── build-apk.ps1    aapt2 + javac + d8 + apksigner 构建脚本
├── design/              9 屏高保真设计稿
├── scripts/             静态导出与 Android 一键构建脚本
├── docs/                截图、隐私、第三方声明、发布清单
└── .github/workflows/   Web CI
```

## 本地运行

### Web

要求 Node.js 20+、pnpm。

```bash
cd app
pnpm install
pnpm dev
```

打开 http://localhost:3000 。

局域网同步（同一 Wi-Fi，浏览器版）：

```bash
pnpm dev:lan
```

### Android APK

要求 Windows、PowerShell、JDK 17、Android SDK（build-tools + platform）、Python 3。

```powershell
# 自动查找 Android SDK / JDK / build-tools；也可显式传入
./scripts/build-android.ps1 `
  -Sdk "C:\Android\sdk" `
  -JavaHome "C:\Program Files\Android\Android Studio\jbr" `
  -Python "python"
```

脚本会：

1. 把 `app/src/app/api` 临时移出（静态导出不支持 API 路由）
2. 以 `NEXT_STANDALONE=1` 执行 `next build`
3. 把产物复制到 `android-shell/assets/web`
4. 用 aapt2 / javac / d8 / zipalign / apksigner 构建 APK

产物：`android-shell/build/moenote-<version>-debug.apk`。

> 项目不提交 `debug.keystore`、APK、`android-shell/assets/web`、`node_modules` 等生成物；构建脚本会自动生成本地调试签名。

## 数据与隐私

- 笔记、设置、笔记元数据：`localStorage["moenote.app.v1"]`
- 文件内容：IndexedDB `moenote.files.v1`
- 天气缓存：`localStorage["moenote.weather.v1"]`
- 不登录、不上传笔记到云端；天气请求会发送城市名到所选提供商；定位仅在你点击「定位」时读取并解析城市
- 详见 [PRIVACY.md](PRIVACY.md)

## 已知限制

- **English / 日本語 已覆盖主要界面**；同步页少数底层诊断提示仍可能保留中文
- **提醒事项尚未接入系统通知**，目前只有 App 内便签与静音标记
- 旧版 `.doc` 可以导入保存，但暂不支持直接预览，建议另存为 `.docx`
- PDF 预览最多渲染前 24 页；EPUB 只解析章节文本，不渲染原始排版
- 蓝牙端到端传输仍需要两台真机验证；局域网发现依赖 UDP 广播
- 当前 APK 使用 debug 签名，发布正式版需要 release keystore、正式签名和隐私政策
- OpenWeatherMap / 和风天气需要用户自行申请 API Key；Key 只保存在本机
- Web / PWA 不能直接开 TCP 服务或做蓝牙 P2P，浏览器版同步依赖局域网服务

完整迭代记录见 [android-shell/README.md](android-shell/README.md)，Web 开发说明见 [app/README.md](app/README.md)。

## 资源与授权

- **项目整体（源代码、文档、看板娘与主题插画）采用 [CC BY-NC 4.0](LICENSE) 授权**：允许非商业用途的复制、修改与再分发，必须保留署名和许可证链接；商业使用需另行取得授权
- 看板娘头像、侧滑栏插画与主题背景由 **NovelAI** 生成，不针对或模仿任何现实画师；项目内按 CC BY-NC 4.0 随项目提供
- 标题字体：站酷快乐体（SIL OFL 1.1）
- UI 图标：本地 SVG
- 第三方依赖与许可证：[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)

## 发布到 GitHub

见 [docs/GITHUB_RELEASE.md](docs/GITHUB_RELEASE.md)。上传前请确认：

- [x] 没有提交 API Key、keystore、APK、`node_modules`
- [x] 设置页 GitHub 地址已指向 `Flianchan-Tech/Moenote`
- [x] 已添加 CC BY-NC 4.0 `LICENSE`
- [ ] 用 release keystore 重新签名 APK
- [x] 附上隐私政策、第三方声明和素材说明
