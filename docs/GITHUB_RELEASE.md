# GitHub 发布清单

## 1. 上传前检查

- [ ] `git status` 中没有 `node_modules`、`.next`、`out`、`android-shell/build`
- [ ] 没有 `debug.keystore`、`*.jks`、`*.apk`、`.env`
- [ ] 没有提交 `.env.local` 或任何 API Key
- [ ] `app/public/pdfjs/pdf.worker.min.mjs` 存在（PDF 预览依赖）
- [ ] `docs/screenshots/` 中是压缩后的截图，不是设备原始大图
- [x] 更新 README 里的 GitHub 地址和版本号
- [x] 已添加 `LICENSE`（CC BY-NC 4.0）
- [x] 看板娘 / 背景图由 NovelAI 生成，按 CC BY-NC 4.0 随项目提供

## 2. 仓库地址

- 仓库：<https://github.com/Flianchan-Tech/Moenote>
- 设置页链接已指向该地址
- 看板娘与主题插画由 NovelAI 生成，不针对或模仿任何现实画师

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
git remote add origin https://github.com/Flianchan-Tech/Moenote.git
git push -u origin main
```

仓库已在 GitHub 创建；如果初始化时勾选了 README，首次推送前先合并远端初始提交，不要把本地提交直接覆盖。
