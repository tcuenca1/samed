<#
.SYNOPSIS
Compila el APK release de SAMed Enfermeria apuntando a una URL HTTPS de produccion.

.EXAMPLE
.\scripts\deploy\build-mobile-apk.ps1 -ApiUrl "https://samed-api.onrender.com"
.\scripts\deploy\build-mobile-apk.ps1 -ApiUrl "https://samed-api.onrender.com" -Install
#>
param(
  [Parameter(Mandatory = $true)]
  [string]$ApiUrl,
  [switch]$Install
)

$ErrorActionPreference = 'Stop'

$ApiUrl = $ApiUrl.TrimEnd('/')
if (-not ($ApiUrl -match '^https?://')) {
  throw "ApiUrl debe iniciar con https:// o http:// (recibido: $ApiUrl)"
}

$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$MobileDir = Join-Path $RepoRoot 'apps\mobile'
$DistDir = Join-Path $MobileDir 'dist'

if (-not $env:ANDROID_HOME) {
  $DefaultSdk = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
  if (Test-Path $DefaultSdk) {
    $env:ANDROID_HOME = $DefaultSdk
    $env:ANDROID_SDK_ROOT = $DefaultSdk
  } else {
    throw "No se encontro Android SDK en $DefaultSdk. Define ANDROID_HOME antes de continuar."
  }
}

$PlatformTools = Join-Path $env:ANDROID_HOME 'platform-tools'
if (Test-Path $PlatformTools) {
  $env:PATH = "$PlatformTools;$env:PATH"
}

$env:EXPO_PUBLIC_API_URL = $ApiUrl

Write-Host "==> Compilando APK de SAMed Enfermeria" -ForegroundColor Cyan
Write-Host "    ANDROID_HOME        : $env:ANDROID_HOME"
Write-Host "    EXPO_PUBLIC_API_URL : $env:EXPO_PUBLIC_API_URL"

Push-Location $MobileDir
try {
  if (-not (Test-Path 'node_modules')) {
    Write-Host "==> Instalando dependencias de apps/mobile..." -ForegroundColor Yellow
    npm ci
    if ($LASTEXITCODE -ne 0) { throw "npm ci fallo con codigo $LASTEXITCODE" }
  }

  Write-Host "==> Generando proyecto nativo Android (expo prebuild)..." -ForegroundColor Yellow
  npx expo prebuild --platform android --clean --non-interactive
  if ($LASTEXITCODE -ne 0) { throw "expo prebuild fallo con codigo $LASTEXITCODE" }

  Push-Location (Join-Path $MobileDir 'android')
  try {
    Write-Host "==> Ejecutando Gradle assembleRelease..." -ForegroundColor Yellow
    .\gradlew.bat assembleRelease --no-daemon
    if ($LASTEXITCODE -ne 0) { throw "gradlew assembleRelease fallo con codigo $LASTEXITCODE" }
  } finally {
    Pop-Location
  }

  $BuiltApk = Join-Path $MobileDir 'android\app\build\outputs\apk\release\app-release.apk'
  if (-not (Test-Path $BuiltApk)) {
    throw "No se encontro el APK generado en $BuiltApk"
  }

  New-Item -ItemType Directory -Path $DistDir -Force | Out-Null
  $TargetApk = Join-Path $DistDir 'samed-enfermeria-release.apk'
  Copy-Item -Path $BuiltApk -Destination $TargetApk -Force

  $SizeMb = [Math]::Round((Get-Item $TargetApk).Length / 1MB, 2)
  Write-Host ""
  Write-Host "APK generado correctamente ($SizeMb MB):" -ForegroundColor Green
  Write-Host "  $TargetApk"

  if ($Install) {
    Write-Host "==> Instalando APK en dispositivo conectado via adb..." -ForegroundColor Yellow
    adb install -r $TargetApk
    if ($LASTEXITCODE -ne 0) { throw "adb install fallo. Verifica depuracion USB y 'adb devices'." }
    Write-Host "APK instalado correctamente en el dispositivo." -ForegroundColor Green
  } else {
    Write-Host "Para instalar en el celular conectado por USB ejecuta:" -ForegroundColor Cyan
    Write-Host "  adb install -r `"$TargetApk`""
  }
} finally {
  Pop-Location
}
