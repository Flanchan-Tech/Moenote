# Moenote v1.4.8

一个本地优先的日系笔记应用：看板娘、磨玻璃 UI、三语界面、局域网 / 蓝牙同步，以及带明日预报的日程天气。

## 本版新增

- 日程表天气卡新增**明日天气**：天气状况、最高 / 最低温
- Open-Meteo、wttr.in、OpenWeatherMap、和风天气均接入明日预报
- 天气缓存升级到 `v2`，旧缓存不会挡住新字段
- 三语文案同步补齐：明日 / Tomorrow / 明日

## 1.4.7 回顾

- 新增 English / 日本語，设置内即时切换
- 主界面、对话框、空状态、日期和主要同步流程完成本地化
- 新建笔记返回键优先回到上一页

## 安装

下载 `moenote-1.4.8-debug.apk` 安装即可，最低 Android 7.0（API 24）。

SHA256 校验文件随 Release 一起提供：

```powershell
Get-FileHash .\moenote-1.4.8-debug.apk -Algorithm SHA256
```

## 已知限制

- 当前 APK 使用 **debug 签名**，不是正式 release 签名
- 提醒事项尚未接入系统通知
- 旧版 `.doc` 可导入但不支持直接预览
- PDF 预览最多前 24 页；EPUB 只解析章节文本
- 蓝牙端到端传输仍需两台真机验证
- 同步页少数底层诊断文案仍可能保留中文
- OpenWeatherMap / 和风天气需要用户自行填写 API Key

## 授权

项目整体（源代码、文档、看板娘与主题插画）采用 **CC BY-NC 4.0**。非商业使用请保留署名和许可证链接；商业使用需另行授权。

看板娘与主题插画由 NovelAI 生成，不针对或模仿任何现实画师。

完整说明见 [README](https://github.com/Flanchan-Tech/Moenote#readme) 和 [LICENSE](https://github.com/Flanchan-Tech/Moenote/blob/main/LICENSE)。
