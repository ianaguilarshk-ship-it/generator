$ErrorActionPreference = "Stop"

$nodeVersion = "v20.19.0"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$toolsDir = Join-Path $root ".tools"
$zipPath = Join-Path $toolsDir "node.zip"
$nodeDir = Join-Path $toolsDir "node-$nodeVersion-win-x64"
$npmCmd = Join-Path $nodeDir "npm.cmd"

New-Item -ItemType Directory -Path $toolsDir -Force | Out-Null

if (-not (Test-Path $npmCmd)) {
  $url = "https://nodejs.org/dist/$nodeVersion/node-$nodeVersion-win-x64.zip"
  Write-Host "Downloading Node.js $nodeVersion ..." -ForegroundColor Cyan
  Invoke-WebRequest -Uri $url -OutFile $zipPath
  Expand-Archive -Path $zipPath -DestinationPath $toolsDir -Force
  Remove-Item $zipPath -Force
}

& $npmCmd --version | Out-Null
Write-Host "Local Node.js ready at $nodeDir" -ForegroundColor Green
Write-Host "Next: run .\\start-dev.ps1" -ForegroundColor Cyan
