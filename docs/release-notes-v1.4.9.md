# Moenote v1.4.9

本次更新加入了完整的本地备份 / 还原能力，并补齐提醒事项的两位年份日期。

## 新增

- **一键备份**：设置页把设置、文件内容、笔记、收藏夹、提醒、日程打包成一个本地 JSON 文件
- **从文件还原**：卸载重装后选择之前保存的备份文件，恢复全部数据并自动刷新
- **文件内容备份**：已导入的文件会连同 IndexedDB 内容一起打包，不只是文件名和状态
- **Android 保存面板**：通过系统「保存到」选择位置，不依赖应用数据目录，卸载不丢
- **提醒日期两位年份**：提醒卡片显示 `YY.MM.DD`，跨年排列更清楚
- 备份包含天气 API Key 时会提示妥善保管

## 1.4.8 回顾

- 日程表天气卡加入明日天气、最高 / 最低温
- Open-Meteo、wttr.in、OpenWeatherMap、和风天气均支持明日预报
- 天气缓存升级到 v2

## 安装

下载 `moenote-1.4.9-debug.apk` 安装，最低 Android 7.0（API 24）。

SHA256 校验文件随 Release 一起提供：

```powershell
Get-FileHash .\moenote-1.4.9-debug.apk -Algorithm SHA256
```

## 已知限制

- 当前 APK 使用 **debug 签名**，不是正式 release 签名
- 提醒事项尚未接入系统通知
- 旧版 `.doc` 可导入但不支持直接预览
- PDF 预览最多前 24 页；EPUB 只解析章节文本
- 蓝牙端到端传输仍需两台真机验证
- 同步页少数底层诊断文案仍可能保留中文
- 备份文件包含天气 API Key，请妥善保管

## 授权

项目整体（源代码、文档、看板娘与主题插画）采用 **CC BY-NC 4.0**。非商业使用请保留署名和许可证链接；商业使用需另行授权。

看板娘与主题插画由 NovelAI 生成，不针对或模仿任何现实画师。

完整说明见 [README](https://github.com/Flanchan-Tech/Moenote#readme) 和 [LICENSE](https://github.com/Flanchan-Tech/Moenote/blob/main/LICENSE)。
