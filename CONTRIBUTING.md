# Contributing

感谢你愿意一起完善 Moenote。

## 开发环境

- Node.js 20+
- pnpm
- Android 构建：Windows + PowerShell + JDK 17 + Android SDK（build-tools、platform）+ Python 3

## Web

```bash
cd app
pnpm install
pnpm dev
```

提交前至少跑一次：

```bash
cd app
pnpm build
```

CI 也会执行同样的构建。

## Android

```powershell
./scripts/build-android.ps1 `
  -Sdk "C:\Android\sdk" `
  -JavaHome "C:\Program Files\Android\Android Studio\jbr" `
  -Python "python"
```

构建产物在 `android-shell/build/`，不要提交。

## 约定

- 使用 TypeScript；不要引入不必要的运行时依赖
- 保持本地优先，不添加需要账号的后端
- 新增功能时同步更新 README、隐私说明和已知限制
- 不要提交密钥、签名文件、APK 或设备截图（截图请放在 `docs/screenshots/`）

## 已知待办

- English UI
- 提醒事项系统通知
- 旧版 `.doc` 预览
- 蓝牙双机端到端验证
- 正式 release 签名和隐私政策
