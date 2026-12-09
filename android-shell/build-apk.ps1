param(
  [string]$Sdk = "",
  [string]$JavaHome = "",
  [string]$BuildTools = "",
  [string]$AndroidJar = "",
  [string]$Python = ""
)

$ErrorActionPreference = 'Stop'
$sourceRoot = $PSScriptRoot
$root = $sourceRoot
if (-not $Sdk) {
  $Sdk = if ($env:ANDROID_SDK_ROOT) { $env:ANDROID_SDK_ROOT } elseif ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { 'D:\Android\sdk' }
}
if (-not $JavaHome) {
  $JavaHome = if ($env:JAVA_HOME) { $env:JAVA_HOME } else { 'C:\Program Files\Android\Android Studio\jbr' }
}
if (-not (Test-Path -LiteralPath $JavaHome)) {
  throw "JavaHome not found: $JavaHome. Set JAVA_HOME or pass -JavaHome."
}
if (-not $BuildTools) {
  $buildToolsRoot = Join-Path $Sdk 'build-tools'
  $buildTools = Get-ChildItem -LiteralPath $buildToolsRoot -Directory |
    Sort-Object Name -Descending |
    Select-Object -First 1 -ExpandProperty FullName
}
if (-not (Test-Path -LiteralPath $BuildTools)) {
  throw "Android build-tools not found: $BuildTools"
}
if (-not $AndroidJar) {
  $platformsRoot = Join-Path $Sdk 'platforms'
  $AndroidJar = Get-ChildItem -LiteralPath $platformsRoot -Directory |
    Sort-Object Name -Descending |
    ForEach-Object { Join-Path $_.FullName 'android.jar' } |
    Where-Object { Test-Path -LiteralPath $_ } |
    Select-Object -First 1
}
if (-not (Test-Path -LiteralPath $AndroidJar)) {
  throw "android.jar not found: $AndroidJar"
}
if (-not $Python) {
  $pythonCommand = Get-Command python -ErrorAction SilentlyContinue
  if ($pythonCommand) { $Python = $pythonCommand.Source }
  elseif ($env:PYTHON) { $Python = $env:PYTHON }
  else { throw "Python was not found. Install Python or pass -Python <path-to-python>." }
}
if (-not (Test-Path -LiteralPath (Join-Path $root 'assets\web'))) {
  throw "android-shell/assets/web is missing. Run scripts/build-standalone-web.ps1 first."
}
$manifest = Get-Content -LiteralPath (Join-Path $root 'AndroidManifest.xml') -Raw
$versionMatch = [regex]::Match($manifest, 'android:versionName="([^"]+)"')
$versionName = if ($versionMatch.Success) { $versionMatch.Groups[1].Value } else { 'dev' }

# aapt2 on Windows does not reliably handle non-ASCII source paths. Build in an
# ASCII temp workspace when the checkout path contains Chinese characters.
if ($sourceRoot -match '[^\x00-\x7F]') {
  $root = Join-Path ([IO.Path]::GetTempPath()) 'moenote-android-build'
  if (Test-Path -LiteralPath $root) { Remove-Item -LiteralPath $root -Recurse -Force }
  New-Item -ItemType Directory -Force -Path $root | Out-Null
  Copy-Item -LiteralPath (Join-Path $sourceRoot 'assets') -Destination $root -Recurse -Force
  Copy-Item -LiteralPath (Join-Path $sourceRoot 'res') -Destination $root -Recurse -Force
  Copy-Item -LiteralPath (Join-Path $sourceRoot 'src') -Destination $root -Recurse -Force
  Copy-Item -LiteralPath (Join-Path $sourceRoot 'AndroidManifest.xml') -Destination $root -Force
  Copy-Item -LiteralPath (Join-Path $sourceRoot 'add_dex.py') -Destination $root -Force
  $sourceKeystore = Join-Path $sourceRoot 'debug.keystore'
  if (Test-Path -LiteralPath $sourceKeystore) {
    Copy-Item -LiteralPath $sourceKeystore -Destination (Join-Path $root 'debug.keystore') -Force
  }
}
$env:JAVA_HOME = $JavaHome
$env:PATH = "$JavaHome\bin;$env:PATH"
$build = Join-Path $root 'build'
$resZip = Join-Path $build 'res.zip'
$baseApk = Join-Path $build 'base.apk'
$classes = Join-Path $build 'classes'
$classesJar = Join-Path $build 'classes.jar'
$dexDir = Join-Path $build 'dex'
$unsigned = Join-Path $build 'unsigned.apk'
$aligned = Join-Path $build 'aligned.apk'
$apk = Join-Path $build ("moenote-$versionName-debug.apk")
$keystore = Join-Path $root 'debug.keystore'

if (Test-Path -LiteralPath $build) { Remove-Item -LiteralPath $build -Recurse -Force }
New-Item -ItemType Directory -Force -Path $build, $classes, $dexDir | Out-Null

Write-Output '== aapt2 compile resources'
& (Join-Path $BuildTools 'aapt2.exe') compile --dir (Join-Path $root 'res') -o $resZip
if ($LASTEXITCODE -ne 0) { throw 'aapt2 compile failed' }

Write-Output '== aapt2 link'
& (Join-Path $BuildTools 'aapt2.exe') link -o $baseApk -I $AndroidJar --manifest (Join-Path $root 'AndroidManifest.xml') -A (Join-Path $root 'assets') --auto-add-overlay -R $resZip
if ($LASTEXITCODE -ne 0) { throw 'aapt2 link failed' }

Write-Output '== javac'
$javaSources = Get-ChildItem -LiteralPath (Join-Path $root 'src') -Recurse -Filter '*.java' | Select-Object -ExpandProperty FullName
& (Join-Path $JavaHome 'bin\javac.exe') -source 17 -target 17 -encoding UTF-8 -classpath $AndroidJar -d $classes $javaSources
if ($LASTEXITCODE -ne 0) { throw 'javac failed' }

Write-Output '== package classes'
& (Join-Path $JavaHome 'bin\jar.exe') cf $classesJar -C $classes .
if ($LASTEXITCODE -ne 0) { throw 'jar failed' }

Write-Output '== d8'
& (Join-Path $BuildTools 'd8.bat') --lib $AndroidJar --min-api 24 --output $dexDir $classesJar
if ($LASTEXITCODE -ne 0) { throw 'd8 failed' }
$dex = Join-Path $dexDir 'classes.dex'
if (-not (Test-Path -LiteralPath $dex)) { throw 'classes.dex missing' }

Write-Output '== add classes.dex'
Copy-Item -LiteralPath $baseApk -Destination $unsigned -Force
& $Python (Join-Path $root 'add_dex.py') $unsigned $dex
if ($LASTEXITCODE -ne 0) { throw 'adding dex failed' }

Write-Output '== zipalign'
& (Join-Path $BuildTools 'zipalign.exe') -f 4 $unsigned $aligned
if ($LASTEXITCODE -ne 0) { throw 'zipalign failed' }

Write-Output '== debug keystore'
if (-not (Test-Path -LiteralPath $keystore)) {
  & (Join-Path $JavaHome 'bin\keytool.exe') -genkeypair -v -keystore $keystore -storepass android -alias androiddebugkey -keypass android -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US"
  if ($LASTEXITCODE -ne 0) { throw 'keytool failed' }
}

Write-Output '== apksigner'
& (Join-Path $BuildTools 'apksigner.bat') sign --ks $keystore --ks-pass pass:android --key-pass pass:android --ks-key-alias androiddebugkey --out $apk $aligned
if ($LASTEXITCODE -ne 0) { throw 'apksigner failed' }
& (Join-Path $BuildTools 'apksigner.bat') verify --verbose $apk

if ($root -ne $sourceRoot) {
  $sourceBuild = Join-Path $sourceRoot 'build'
  New-Item -ItemType Directory -Force -Path $sourceBuild | Out-Null
  $publishedApk = Join-Path $sourceBuild (Split-Path -Leaf $apk)
  Copy-Item -LiteralPath $apk -Destination $publishedApk -Force
  $tempKeystore = Join-Path $root 'debug.keystore'
  $sourceKeystore = Join-Path $sourceRoot 'debug.keystore'
  if ((Test-Path -LiteralPath $tempKeystore) -and -not (Test-Path -LiteralPath $sourceKeystore)) {
    Copy-Item -LiteralPath $tempKeystore -Destination $sourceKeystore -Force
  }
  $apk = $publishedApk
}

Write-Output "APK: $apk"
Get-Item -LiteralPath $apk | Select-Object FullName,Length
