# Redeploys the committed code (git HEAD) to the three Vercel projects.
# Only committed files are uploaded, so .env files and resume-be-main/output never leave this PC.
#
# Usage:  powershell -ExecutionPolicy Bypass -File .\deploy-vercel.ps1            (all three)
#         powershell -ExecutionPolicy Bypass -File .\deploy-vercel.ps1 -Only api  (api | app | admin)
# First time on a new PC: run `npx vercel login` once.
param([ValidateSet('all', 'api', 'app', 'admin')][string]$Only = 'all')
$ErrorActionPreference = 'Stop'

$root = $PSScriptRoot
$node = Join-Path $root '.tools\node-v20.19.0-win-x64'
if (Test-Path $node) { $env:Path = "$node;$env:Path" }

$orgId = 'team_VW3RdJz406P6Qr4K62W18O3U'
$projects = @(
  @{ name = 'api';   dir = 'resume-be-main'; id = 'prj_zO0ZFCPR5auIycfD0BYkEkYFuOU4'; url = 'https://resume-builder-api-virid.vercel.app' },
  @{ name = 'app';   dir = 'resume-fe-main'; id = 'prj_8QljPUV3pYWYu4S7eVezYDe2ohpF'; url = 'https://resume-builder-app-chi-plum.vercel.app' },
  @{ name = 'admin'; dir = 'resume-db';      id = 'prj_IOWNzYaaImgLBw5jN7ct4NRzAofT'; url = 'https://resume-builder-admin-six.vercel.app' }
)

if (git -C $root status --porcelain) {
  Write-Warning 'You have uncommitted changes. They will NOT be deployed; commit them first.'
}

$tmp = Join-Path $env:TEMP ('resume-builder-vercel-deploy-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
New-Item -ItemType Directory $tmp | Out-Null
git -C $root archive --format=zip -o "$tmp\src.zip" HEAD
if ($LASTEXITCODE) { throw 'git archive failed' }
Expand-Archive "$tmp\src.zip" "$tmp\src"

foreach ($p in $projects) {
  if ($Only -ne 'all' -and $Only -ne $p.name) { continue }
  Write-Host "`n=== Deploying $($p.name) ($($p.dir)) -> $($p.url)" -ForegroundColor Cyan
  $dir = Join-Path "$tmp\src" $p.dir
  New-Item -ItemType Directory "$dir\.vercel" -Force | Out-Null
  @{ projectId = $p.id; orgId = $orgId } | ConvertTo-Json | Set-Content "$dir\.vercel\project.json" -Encoding ascii
  Push-Location $dir
  try {
    npx --yes vercel@latest deploy --prod --yes
    if ($LASTEXITCODE) { throw "Deploy failed: $($p.name)" }
  } finally {
    Pop-Location
  }
}

Write-Host "`nDone." -ForegroundColor Green
# Best effort: Windows sometimes keeps the folder open for a moment after the upload.
try { Remove-Item -Recurse -Force $tmp -ErrorAction Stop } catch { Write-Host "(Temporary folder left at $tmp; safe to delete.)" }
