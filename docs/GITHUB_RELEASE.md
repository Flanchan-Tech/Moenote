# GitHub 发布清单

## 1. 上传前检查

- [ ] `git status` 中没有 `node_modules`、`.next`、`out`、`android-shell/build`
- [ ] 没有 `debug.keystore`、`*.jks`、`*.apk`、`.env`
- [ ] 没有提交 `.env.local` 或任何 API Key
- [ ] `app/public/pdfjs/pdf.worker.min.mjs` 存在（PDF 预览依赖）
- [ ] `docs/screenshots/` 中是压缩后的截图，不是设备原始大图
- [ ] 更新 README 里的 GitHub 地址和版本号
- [ ] 选择并添加 `LICENSE`（当前默认未授权）
- [ ] 如果公开图片，确认看板娘 / 背景图的授权

## 2. 仓库地址

设置页的 GitHub 链接目前是占位地址。发布前可以：

- 直接修改 `app/src/app/settings/page.tsx` 中的 `https://github.com/moenote`
- 或者改成构建时环境变量，避免把个人仓库地址写死

## 3. 正式签名

当前 APK 使用 debug key，只适合本地测试。正式发布请：

```powershell
keytool -genkeypair -v -keystore release.keystore -alias moenote `
  -keyalg RSA -keysize 2048 -validity 10000
```

然后修改 `android-shell/build-apk.ps1` 的签名参数，或增加 `-ReleaseKeystore` 参数。不要把 release keystore 或密码提交到仓库。

## 4. 构建 APK

```powershell
./scripts/build-android.ps1 `
  -Sdk "C:\Android\sdk" `
  -JavaHome "C:\Program Files\Android\Android Studio\jbr" `
  -Python "python"
```

产物位于 `android-shell/build/moenote-<version>-debug.apk`，不要直接提交；在 GitHub Releases 上传。

## 5. 发布说明模板

```markdown
## Moenote vX.Y.Z

### 新增
- ...

### 修复
- ...

### 已知限制
- 三语界面已覆盖主要页面；同步页少量底层诊断仍可能为中文
- 提醒事项尚未接入系统通知
- 旧版 .doc 暂不支持预览
- 蓝牙端到端仍需双机验证
```

## 6. 建议的 GitHub 设置

- 默认分支：`main`
- Release：附加 APK + SHA256
- Issues：启用 Bug report / Feature request
- Security：启用私密漏洞报告
- Actions：Web CI 会执行 `pnpm build`；Android 构建目前建议在本地 Windows 执行

## 7. 首次提交

```bash
git init -b main
git add .
git commit -m "feat: add English and Japanese localization for Moenote 1.4.7"
git remote add origin <your-repository-url>
git push -u origin main
```
