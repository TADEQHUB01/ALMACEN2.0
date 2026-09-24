$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Set-Location $root

function Test-Port($port) {
    return [bool](Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue)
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

$cloudflared = Join-Path $env:TEMP "cloudflared.exe"
if (-not (Test-Path $cloudflared)) {
    Write-Host "Descargando cloudflared..."
    curl.exe -L "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe" -o $cloudflared
}

Write-Host ""
Write-Host "Tunel Cloudflare — deja esta ventana abierta" -ForegroundColor Cyan
Write-Host ""

& $cloudflared tunnel --url http://127.0.0.1:5200
