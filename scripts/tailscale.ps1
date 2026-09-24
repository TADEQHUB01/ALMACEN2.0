$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$tailscale = "C:\Program Files\Tailscale\tailscale.exe"
Set-Location $root

function Test-Port($port) {
    return [bool](Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)
}

if (-not (Test-Path $tailscale)) {
    Write-Host "Instala Tailscale primero: https://tailscale.com/download" -ForegroundColor Red
    exit 1
}

$status = & $tailscale status 2>&1
if ($status -match "Logged out") {
    Write-Host "Inicia sesion en Tailscale y vuelve a correr este script." -ForegroundColor Red
    exit 1
}

if (-not (Test-Port 5001)) {
    Write-Host "Iniciando API..."
    Start-Process -WindowStyle Minimized python -ArgumentList "Backend/server.py" -WorkingDirectory $root
    Start-Sleep -Seconds 2
}

if (-not (Test-Port 5200)) {
    Write-Host "Iniciando frontend..."
    Start-Process -WindowStyle Minimized npm -ArgumentList "run dev" -WorkingDirectory $root
    Start-Sleep -Seconds 3
}

& $tailscale serve --bg --https=443 http://127.0.0.1:5200 | Out-Null

$url = "https://blacktadeus.bilberry-garibaldi.ts.net"
Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  ALMACEN LISTO (Tailscale)" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "URL para compartir:" -ForegroundColor Green
Write-Host "  $url" -ForegroundColor Yellow
Write-Host ""
Write-Host "La otra persona debe:" -ForegroundColor White
Write-Host "  1. Aceptar tu invitacion de Tailscale"
Write-Host "  2. Tener Tailscale en Connected"
Write-Host "  3. Abrir la URL de arriba en el navegador"
Write-Host ""
Write-Host "Login: admin1/1234 o admin2/1234" -ForegroundColor DarkGray
Write-Host ""
Write-Host "Deja esta PC encendida y no suspendas." -ForegroundColor Yellow
Write-Host ""
