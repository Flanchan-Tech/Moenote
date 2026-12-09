# 安全说明

## 报告问题

请不要在公开 Issue 中粘贴 API Key、签名文件或完整的个人笔记。可以通过仓库维护者的私密联系方式报告安全问题。

## 设计边界

- 数据默认保存在本机；没有账号、云端笔记或服务端数据库
- 天气 API Key 只保存在本机 `localStorage`
- Android 调试版使用公开的 debug keystore，不能作为正式发布签名
- 局域网 / 蓝牙同步传输的是本地明文 JSON，当前没有端到端加密
- 文件预览在 WebView 本地渲染；不执行上传的文档脚本
- Markdown / DOCX / EPUB 预览会把文件内容作为 HTML 或文本渲染，请只打开可信文件

## 发布要求

正式发布前请：

1. 使用自己的 release keystore 重新签名 APK
2. 确认仓库没有提交 `debug.keystore`、`.apk`、`.env` 或 API Key
3. 检查依赖安全公告
4. 附上 PRIVACY.md 与 THIRD_PARTY_NOTICES.md
