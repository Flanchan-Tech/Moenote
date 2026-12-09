param(
  [string]$Sdk = "",
  [string]$JavaHome = "",
  [string]$BuildTools = "",
  [string]$AndroidJar = "",
  [string]$Python = ""
)

$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path

& (Join-Path $PSScriptRoot "build-standalone-web.ps1")
if ($LASTEXITCODE -ne 0) { throw "standalone web build failed" }

$apkArgs = @{}
if ($Sdk) { $apkArgs["Sdk"] = $Sdk }
if ($JavaHome) { $apkArgs["JavaHome"] = $JavaHome }
if ($BuildTools) { $apkArgs["BuildTools"] = $BuildTools }
if ($AndroidJar) { $apkArgs["AndroidJar"] = $AndroidJar }
if ($Python) { $apkArgs["Python"] = $Python }

& (Join-Path $repoRoot "android-shell\build-apk.ps1") @apkArgs
if ($LASTEXITCODE -ne 0) { throw "APK build failed" }
