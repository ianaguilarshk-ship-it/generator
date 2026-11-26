# Starts backend + main frontend + resume-db in separate Windows processes (survive Cursor close).
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$nodeDir = Join-Path $root '.tools\node-v20.19.0-win-x64'
$logs = Join-Path $root '.run-logs'
New-Item -ItemType Directory -Force -Path $logs | Out-Null

$envBlock = @"
`$env:Path = '$nodeDir;' + `$env:Path
Set-Location '{0}'
npm run dev *> '{1}'
"@

$beCmd = $envBlock -f (Join-Path $root 'resume-be-main'), (Join-Path $logs 'backend.log')
$feCmd = $envBlock -f (Join-Path $root 'resume-fe-main'), (Join-Path $logs 'frontend.log')
$dbCmd = $envBlock -f (Join-Path $root 'resume-db'), (Join-Path $logs 'resume-db.log')

Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', $beCmd) -WindowStyle Minimized
Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', $feCmd) -WindowStyle Minimized
Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', $dbCmd) -WindowStyle Minimized

Write-Host 'Started detached:'
Write-Host '  backend    -> http://localhost:3009  (log: .run-logs/backend.log)'
Write-Host '  frontend   -> http://localhost:3006  (log: .run-logs/frontend.log)'
Write-Host '  resume-db  -> http://localhost:3010  (log: .run-logs/resume-db.log)'
Write-Host 'These keep running after Cursor closes. Close their PowerShell windows (or kill the node processes) to stop.'
