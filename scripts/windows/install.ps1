$ErrorActionPreference = "Stop"

$Repo = "mayastranawalokanusantara/mayacode"
$AgenticwayRepo = "mayastranawalokanusantara/mayaagenticway"
$Version = if ($env:MAYACODE_VERSION) { $env:MAYACODE_VERSION } else { "latest" }

Write-Host ""
Write-Host "  Mayacode installer for Windows"
Write-Host "  =============================="
Write-Host ""

if ([Environment]::OSVersion.Platform -ne "Win32NT") {
  throw "This installer targets Windows."
}

if ($Version -eq "latest") {
  $Release = Invoke-RestMethod -Uri "https://api.github.com/repos/$Repo/releases/latest" -UseBasicParsing
} else {
  $Release = Invoke-RestMethod -Uri "https://api.github.com/repos/$Repo/releases/tags/$Version" -UseBasicParsing
}

$Asset = $Release.assets | Where-Object { $_.name -like "*.exe" } | Select-Object -First 1
if (-not $Asset) {
  throw "No Windows installer is published for this release yet. Windows packaging is planned for the next release."
}

$Temp = Join-Path $env:TEMP ("mayacode-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $Temp | Out-Null

try {
  $Installer = Join-Path $Temp $Asset.name
  Write-Host "[*] Downloading $($Asset.browser_download_url)"
  Invoke-WebRequest -Uri $Asset.browser_download_url -OutFile $Installer -UseBasicParsing

  $ChecksumAsset = $Release.assets | Where-Object { $_.name -eq "SHA256SUMS" } | Select-Object -First 1
  if ($ChecksumAsset) {
    $ChecksumFile = Join-Path $Temp "SHA256SUMS"
    Invoke-WebRequest -Uri $ChecksumAsset.browser_download_url -OutFile $ChecksumFile -UseBasicParsing
    $Expected = (Get-Content $ChecksumFile | Where-Object { $_ -match [regex]::Escape($Asset.name) }) -split '\s+' | Select-Object -First 1
    $Actual = (Get-FileHash -Algorithm SHA256 -Path $Installer).Hash.ToLower()
    if ($Expected -and $Actual -ne $Expected.ToLower()) {
      throw "Checksum verification failed for $($Asset.name)"
    }
    Write-Host "[OK] Checksum verified"
  }

  Write-Host "[*] Installing Mayacode"
  $Process = Start-Process -FilePath $Installer -ArgumentList "/S" -Wait -PassThru
  if ($Process.ExitCode -ne 0) {
    throw "The installer exited with code $($Process.ExitCode)"
  }
  Write-Host "[OK] Mayacode installed"
} finally {
  if (Test-Path $Temp) {
    Remove-Item -Recurse -Force $Temp
  }
}

if ($env:MAYACODE_SKIP_AGENTICWAY -ne "1") {
  Write-Host "[*] Installing Mayaagenticway"
  $AgenticwayUrl = "https://raw.githubusercontent.com/$AgenticwayRepo/main/install.ps1"
  Invoke-Expression (Invoke-WebRequest -Uri $AgenticwayUrl -UseBasicParsing).Content
}

Write-Host ""
Write-Host "[OK] Installation complete. Launch Mayacode from the Start menu."
Write-Host ""
