$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Set-Location $root

function Test-Port($port) {
    return [bool](Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)
}

if (-not (Test-Port 5001)) {
    Write-Host "Iniciando API en puerto 5001..."
    Start-Process -WindowStyle Minimized python -ArgumentList "Backend/server.py" -WorkingDirectory $root
    Start-Sleep -Seconds 2
}

if (-not (Test-Port 5200)) {
    Write-Host "Iniciando frontend en puerto 5200..."
    Start-Process -WindowStyle Minimized npm -ArgumentList "run dev" -WorkingDirectory $root
    Start-Sleep -Seconds 3
}

$cloudflared = Join-Path $env:TEMP "cloudflared.exe"
if (-not (Test-Path $cloudflared)) {
    Write-Host "Descargando cloudflared..."
    curl.exe -L "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe" -o $cloudflared
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  COMPARTIR ALMACEN (fuera de tu red)" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "IMPORTANTE antes de salir de casa:" -ForegroundColor Yellow
Write-Host "  1. Deja esta PC ENCENDIDA (sin suspender)"
Write-Host "  2. No cierres esta ventana"
Write-Host "  3. Copia el enlace https://....trycloudflare.com que salga abajo"
Write-Host ""
Write-Host "Iniciando tunel publico..." -ForegroundColor Green
Write-Host ""

& $cloudflared tunnel --url http://127.0.0.1:5200
