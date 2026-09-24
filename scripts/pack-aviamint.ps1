param(
  [Parameter(Mandatory = $true)][string]$Version,
  [Parameter(Mandatory = $true)][string]$Theme,
  [Parameter(Mandatory = $true)][string]$EnableEms,
  [string]$Suffix = ""
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$env:NODE_OPTIONS = "--use-system-ca"
$env:NODE_TLS_REJECT_UNAUTHORIZED = "0"
$asarCli = Join-Path $root "node_modules\@electron\asar\bin\asar.mjs"
$builderCli = Join-Path $root "node_modules\electron-builder\cli.js"
if (-not (Test-Path $asarCli)) { throw "Falta @electron/asar. Ejecuta npm install." }
if (-not (Test-Path $builderCli)) { throw "Falta electron-builder. Ejecuta npm install." }

$env:VITE_ENABLE_EMS = $EnableEms
$env:VITE_APP_THEME = $Theme
$env:VITE_APP_VERSION = $Version

$label = if ($Suffix) { "$Version $Suffix" } else { $Version }
Write-Host ">>> Vite build AviaMint $label (theme=$Theme ems=$EnableEms)"
& npx vite build
if ($LASTEXITCODE -ne 0) { throw "vite build $Version failed" }

$unpacked = Join-Path $root "release\win-unpacked"
$asarPath = Join-Path $unpacked "resources\app.asar"
if (-not (Test-Path $asarPath)) { throw "No existe $asarPath. Genera primero release/win-unpacked." }

$work = Join-Path $root "release\asar-work"
if (Test-Path $work) { Remove-Item $work -Recurse -Force }
New-Item -ItemType Directory -Path $work | Out-Null

Write-Host ">>> Actualizando app.asar"
& node $asarCli extract $asarPath $work
if ($LASTEXITCODE -ne 0) { throw "asar extract failed" }

$distDest = Join-Path $work "dist"
if (Test-Path $distDest) { Remove-Item $distDest -Recurse -Force }
Copy-Item -Recurse (Join-Path $root "dist") $distDest

$electronDest = Join-Path $work "electron"
if (-not (Test-Path $electronDest)) { New-Item -ItemType Directory -Path $electronDest | Out-Null }
Copy-Item -Force (Join-Path $root "electron\*") $electronDest

$pkgPath = Join-Path $work "package.json"
if (Test-Path $pkgPath) {
  $pkg = Get-Content $pkgPath -Raw | ConvertFrom-Json
  $pkg.version = $Version
  $pkg | ConvertTo-Json -Depth 20 | Set-Content $pkgPath -Encoding utf8
}

& node $asarCli pack $work $asarPath
if ($LASTEXITCODE -ne 0) { throw "asar pack failed" }
Remove-Item $work -Recurse -Force

$tag = if ($Suffix) { "$Version-$Suffix" } else { $Version }
$nsisName = "AviaMint-$tag-Setup.exe"
$portableName = "AviaMint-$tag-Portable.exe"

Write-Host ">>> electron-builder $tag"
& node $builderCli --win nsis portable --prepackaged $unpacked `
  "--config.extraMetadata.version=$Version" `
  "--config.nsis.artifactName=$nsisName" `
  "--config.portable.artifactName=$portableName"
if ($LASTEXITCODE -ne 0) { throw "electron-builder failed" }

$outDir = Join-Path (Split-Path $root) "AVIAMINT"
if (-not (Test-Path $outDir)) { New-Item -ItemType Directory -Path $outDir | Out-Null }

Get-ChildItem (Join-Path $root "release") -File | Where-Object {
  $_.Name -like "AviaMint-$tag-*" -and $_.Extension -eq ".exe"
} | ForEach-Object {
  $dest = Join-Path $outDir $_.Name
  Copy-Item $_.FullName $dest -Force
  Write-Host ">>> Copiado $($_.Name) -> AVIAMINT"
}

Write-Host ">>> Listo AviaMint $label"
