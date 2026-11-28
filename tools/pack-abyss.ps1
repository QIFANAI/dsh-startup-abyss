# Build releases/dsh-startup-abyss-<version>.tgz from this repository.
#
# Usage:
#   pwsh -NoProfile -File tools\pack-abyss.ps1
#   pwsh -NoProfile -File tools\pack-abyss.ps1 -Version 0.8.1
#
# Requires tar.exe (Windows 10 1803+). The rebuilt tgz is a valid installable
# package; its README.md is this repository's README, so its SHA256 differs
# from the official 0.8.1 release asset (whose README is the original one).
# The runtime files under lib/ are byte-identical.

param(
  [string]$Version = ''
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
if (-not $Version) {
  $Version = (Get-Content (Join-Path $root 'package.json') -Raw -Encoding UTF8 | ConvertFrom-Json).version
}
$stage = Join-Path $env:TEMP ('abyss-pack-' + [Guid]::NewGuid().ToString('N').Substring(0, 8))
$pkg = Join-Path $stage 'package'
$releases = Join-Path $root 'releases'
$tgz = Join-Path $releases ("dsh-startup-abyss-$Version.tgz")

try {
  New-Item -ItemType Directory -Force -Path $pkg | Out-Null
  Copy-Item (Join-Path $root 'package.json') $pkg
  Copy-Item (Join-Path $root 'cordis.patch.yml') $pkg
  Copy-Item (Join-Path $root 'README.md') $pkg
  Copy-Item (Join-Path $root 'lib') (Join-Path $pkg 'lib') -Recurse

  foreach ($rel in @(
    'lib\index.js', 'lib\client.js', 'lib\skin.js', 'lib\skin.css',
    'lib\splash.js', 'lib\splash.css', 'lib\splash\index.html',
    'lib\assets\bg-1080.mp4', 'lib\assets\bg-ambient.mp4',
    'lib\assets\bg-poster.jpg', 'lib\assets\bg-poster-blur.jpg',
    'lib\splash\assets\media\hero.mp4', 'lib\splash\assets\media\hero_edge.mp4',
    'lib\splash\assets\media\ambience.m4a',
    'lib\splash\assets\fonts\montserrat-regular.woff2',
    'cordis.patch.yml'
  )) {
    if (-not (Test-Path -LiteralPath (Join-Path $pkg $rel))) { throw "missing runtime file: $rel" }
  }

  New-Item -ItemType Directory -Force -Path $releases | Out-Null
  if (Test-Path -LiteralPath $tgz) { Remove-Item -LiteralPath $tgz -Force }
  & tar.exe -czf $tgz -C $stage package
  if ($LASTEXITCODE -ne 0) { throw "tar failed with exit $LASTEXITCODE" }

  $hash = (Get-FileHash -LiteralPath $tgz -Algorithm SHA256).Hash.ToLowerInvariant()
  $files = @(Get-ChildItem -LiteralPath $pkg -Recurse -File)
  Write-Host ("packed {0} -> {1:N1} MB / {2} files" -f $tgz, ((Get-Item $tgz).Length / 1MB), $files.Count)
  Write-Host ("sha256 " + $hash)
} finally {
  if (Test-Path -LiteralPath $stage) { Remove-Item -LiteralPath $stage -Recurse -Force -ErrorAction SilentlyContinue }
}
