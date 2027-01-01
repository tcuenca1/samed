<#
.SYNOPSIS
Mantiene despierto el backend en Render Free solo durante la sustentacion
(evita cold starts sin consumir la cuota mensual de 750 h/mes el resto del mes).

.EXAMPLE
.\scripts\deploy\keepalive-demo.ps1 -ApiUrl "https://samed-api.onrender.com" -WebUrl "https://samed-web.vercel.app"
#>
param(
  [Parameter(Mandatory = $true)]
  [string]$ApiUrl,
  [string]$WebUrl = '',
  [int]$IntervalSeconds = 240
)

$ErrorActionPreference = 'Continue'
$ApiHealth = "$($ApiUrl.TrimEnd('/'))/health"
$MockHealth = if ($WebUrl) { "$($WebUrl.TrimEnd('/'))/api/health" } else { '' }

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " SAMed Keep-Alive para Sustentacion (Ctrl+C para detener)" -ForegroundColor Cyan
Write-Host " API  : $ApiHealth"
if ($MockHealth) { Write-Host " Mock : $MockHealth" }
Write-Host " Cada : $IntervalSeconds segundos"
Write-Host "==========================================================" -ForegroundColor Cyan

while ($true) {
  $ts = (Get-Date).ToString('HH:mm:ss')
  $sw = [System.Diagnostics.Stopwatch]::StartNew()
  try {
    $res = Invoke-RestMethod -Uri $ApiHealth -Method Get -TimeoutSec 60
    $sw.Stop()
    $dbState = if ($res.components.database) { $res.components.database } else { 'unknown' }
    Write-Host "[$ts] API OK ($($sw.ElapsedMilliseconds) ms) | status=$($res.status) | db=$dbState" -ForegroundColor Green
  } catch {
    $sw.Stop()
    Write-Host "[$ts] API ERROR ($($sw.ElapsedMilliseconds) ms): $($_.Exception.Message)" -ForegroundColor Red
  }

  if ($MockHealth) {
    try {
      $mRes = Invoke-RestMethod -Uri $MockHealth -Method Get -TimeoutSec 15
      Write-Host "[$ts] MOCK OK | status=$($mRes.status)" -ForegroundColor DarkGreen
    } catch {
      Write-Host "[$ts] MOCK ERROR: $($_.Exception.Message)" -ForegroundColor Yellow
    }
  }

  Start-Sleep -Seconds $IntervalSeconds
}
