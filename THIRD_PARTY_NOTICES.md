# Third-party notices

Moenote 使用以下第三方软件和资源。完整许可证文本以各上游项目为准。

## Runtime / build

| Component | License | Notes |
| --- | --- | --- |
| Next.js | MIT | https://github.com/vercel/next.js |
| React / React DOM | MIT | https://github.com/facebook/react |
| TypeScript | Apache-2.0 | https://github.com/microsoft/TypeScript |
| pnpm | MIT | https://github.com/pnpm/pnpm |
| PDF.js (`pdfjs-dist`) | Apache-2.0 | PDF 预览；worker 位于 `app/public/pdfjs/` |
| mammoth | BSD-2-Clause | DOCX 转 HTML |
| JSZip | MIT or GPL-3.0 | EPUB 解包 |
| marked | MIT | Markdown 渲染 |

## Fonts / art

| Resource | License / status |
| --- | --- |
| 站酷快乐体（ZCOOL KuaiLe） | SIL Open Font License 1.1；文件位于 `app/public/fonts/` |
| 看板娘头像、侧滑栏插画、背景图 | 项目设计资源；发布前请确认作者授权 |
| UI 图标、SVG 插画 | 项目内绘制 |

## Platform

Android SDK / build-tools 由构建者自行从 Android 官方渠道安装，不随仓库分发。

如果你的使用场景需要再分发本项目的代码或图片，请先补充 `LICENSE` 并核对上述资源授权。
