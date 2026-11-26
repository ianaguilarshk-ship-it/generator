$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$nodeDir = Join-Path $root ".tools\node-v20.19.0-win-x64"
$npmCmd = Join-Path $nodeDir "npm.cmd"

if (-not (Test-Path $npmCmd)) {
  Write-Host "Local Node.js not found at $nodeDir" -ForegroundColor Red
  Write-Host "Re-run setup or download Node v20.19.0 zip into .tools first." -ForegroundColor Yellow
  exit 1
}

# Make local node/npm available to child shells.
$env:Path = "$nodeDir;$env:Path"

$backendDir = Join-Path $root "resume-be-main"
$frontendDir = Join-Path $root "resume-fe-main"

if (-not (Test-Path $backendDir) -or -not (Test-Path $frontendDir)) {
  Write-Host "Expected folders resume-be-main and resume-fe-main under $root" -ForegroundColor Red
  exit 1
}

$backendCommand = "& '$npmCmd' run dev"
$frontendCommand = "& '$npmCmd' run dev"

Start-Process powershell -ArgumentList @(
  "-NoExit",
  "-Command",
  "`$env:Path='$nodeDir;' + `$env:Path; Set-Location '$backendDir'; $backendCommand"
)

Start-Process powershell -ArgumentList @(
  "-NoExit",
  "-Command",
  "`$env:Path='$nodeDir;' + `$env:Path; Set-Location '$frontendDir'; $frontendCommand"
)

Write-Host "Started backend and frontend in separate PowerShell windows." -ForegroundColor Green
Write-Host "Backend:  http://localhost:3007" -ForegroundColor Cyan
Write-Host "Frontend: http://localhost:3006" -ForegroundColor Cyan
