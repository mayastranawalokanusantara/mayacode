$ErrorActionPreference = "Stop"

if ($env:OS -ne "Windows_NT") {
  throw "This build script targets Windows."
}

$Root = Resolve-Path (Join-Path $PSScriptRoot "../..")
Set-Location $Root

Write-Host ""
Write-Host "  Mayacode Windows build"
Write-Host "  ======================"
Write-Host ""

foreach ($command in @("node", "npm")) {
  if (-not (Get-Command $command -ErrorAction SilentlyContinue)) {
    throw "Required command not found: $command"
  }
}

$NodeVersion = (& node -p "process.versions.node").Split(".")[0]
if ([int]$NodeVersion -lt 22) {
  throw "Node 22 or newer is required."
}

if (-not (Test-Path "node_modules")) {
  npm ci --ignore-scripts --no-audit --no-fund
}
if (-not (Test-Path "node_modules/electron/dist/electron.exe")) {
  node node_modules/electron/install.js
}

npm run typecheck
if ($LASTEXITCODE -ne 0) { throw "Typecheck failed" }
npm test
if ($LASTEXITCODE -ne 0) { throw "Tests failed" }
npm run build
if ($LASTEXITCODE -ne 0) { throw "Application build failed" }

npx electron-builder --win nsis --x64
if ($LASTEXITCODE -ne 0) { throw "Windows packaging failed" }

$Installer = Get-ChildItem "dist" -Filter "mayacode_*_x64.exe" | Select-Object -First 1
if (-not $Installer) {
  throw "The Windows installer was not produced."
}

Write-Host "[OK] Windows installer: $($Installer.FullName)"
Write-Host ""
