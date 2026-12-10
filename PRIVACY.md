# 隐私说明

Moenote 是本地优先应用，没有账号系统，也不会上传笔记正文到项目服务器。

## 保存在本机

- `localStorage["moenote.app.v1"]`：笔记、收藏夹、提醒、日程、设置、文件元数据
- IndexedDB `moenote.files.v1`：导入文件的副本
- `localStorage["moenote.weather.v1"]`：最近一次天气结果
- Android App 还使用系统 WebView 存储保存上述数据

卸载 App 或在系统设置里清除应用数据，会删除这些内容。

## 会访问网络的功能

- **天气**：根据你设置的城市向所选提供商发起请求；如果使用「定位」，会读取定位并交给系统 `Geocoder` 解析城市
  - Open-Meteo：`open-meteo.com`
  - wttr.in
  - OpenWeatherMap（需要你填写 API Key）
  - 和风天气（需要你填写 API Key）
- **一言**：侧滑栏会向 `v1.hitokoto.cn` 请求句子；失败 / 超时使用本地句子
- **局域网同步**：
  - Android 原生版在同一 Wi-Fi 内使用 UDP 广播发现、TCP 直连
  - Web / PWA 版需要你自行运行局域网服务；房间只保存在服务进程内存中
- **蓝牙同步**：Android 原生版使用系统蓝牙 RFCOMM；Web 版通过系统分享面板发送同步包

## 权限

Android 版可能请求：

- 网络
- 定位（只有点击「定位」时）
- 蓝牙（只有在蓝牙同步页时）
- 文件选择（Storage Access Framework，不申请全盘存储权限）

App 不读取通讯录、短信、通话记录或后台位置。

## API Key

OpenWeatherMap / 和风天气的 Key 只保存在本机 `localStorage`，不会同步到其他设备，也不会提交到项目仓库。

## 第三方

第三方依赖和字体见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。项目整体（含看板娘与主题插画）采用 [CC BY-NC 4.0](LICENSE)；非商业转载请保留署名和许可证链接，商业使用需另行授权。
