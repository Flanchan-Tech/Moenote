param(
  [string]$AppDir = "",
  [string]$OutDir = "",
  [string]$Pnpm = ""
)

$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
if (-not $AppDir) { $AppDir = Join-Path $repoRoot "app" }
if (-not $OutDir) { $OutDir = Join-Path $repoRoot "android-shell\assets\web" }
$AppDir = (Resolve-Path $AppDir).Path
$OutDir = [IO.Path]::GetFullPath($OutDir)

if (-not $Pnpm) {
  $pnpmCommand = Get-Command pnpm -ErrorAction SilentlyContinue
  if ($pnpmCommand) {
    $Pnpm = $pnpmCommand.Source
  } elseif ($env:PNPM) {
    $Pnpm = $env:PNPM
  } else {
    throw "pnpm was not found. Install pnpm or pass -Pnpm <path-to-pnpm>."
  }
}

$api = Join-Path $AppDir "src\app\api"
$apiBackup = Join-Path ([IO.Path]::GetTempPath()) ("moenote-api-" + [guid]::NewGuid().ToString("N"))
$oldStandalone = $env:NEXT_STANDALONE
$oldTelemetry = $env:NEXT_TELEMETRY_DISABLED
$movedApi = $false

try {
  if (Test-Path -LiteralPath $api) {
    Move-Item -LiteralPath $api -Destination $apiBackup -Force
    $movedApi = $true
  }
  if (Test-Path -LiteralPath $OutDir) {
    Remove-Item -LiteralPath $OutDir -Recurse -Force
  }
  New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

  $env:NEXT_STANDALONE = "1"
  $env:NEXT_TELEMETRY_DISABLED = "1"
  Push-Location $AppDir
  try {
    & $Pnpm build
    if ($LASTEXITCODE -ne 0) { throw "next build failed" }
  } finally {
    Pop-Location
  }

  $out = Join-Path $AppDir "out"
  if (-not (Test-Path -LiteralPath $out)) { throw "static export directory is missing: $out" }
  Copy-Item -Path (Join-Path $out "*") -Destination $OutDir -Recurse -Force
  Write-Output "STATIC_OUT=$OutDir"
} finally {
  if ($movedApi -and (Test-Path -LiteralPath $apiBackup)) {
    if (Test-Path -LiteralPath $api) { Remove-Item -LiteralPath $api -Recurse -Force }
    Move-Item -LiteralPath $apiBackup -Destination $api -Force
  }
  $env:NEXT_STANDALONE = $oldStandalone
  $env:NEXT_TELEMETRY_DISABLED = $oldTelemetry
}
