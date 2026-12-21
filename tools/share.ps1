param([switch]$Personal)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$env:CARGO_ENCODED_RUSTFLAGS = @("--remap-path-prefix=$HOME=build", "--remap-path-prefix=$PWD=workspace") -join [char]31
$config = if ($Personal) { @() } else { @('--config', 'src-tauri/share.conf.json') }
& ./node_modules/.bin/tauri.cmd build --no-bundle @config
if ($LASTEXITCODE) { throw 'Desktop build failed' }
$exe = (Get-Item -LiteralPath 'src-tauri/target/release/folio-resume.exe').FullName
$id = if ($Personal) { 'studio.folio.resume' } else { 'studio.folio.editor' }
$raw = [IO.File]::ReadAllBytes($exe)
$binary = [Text.Encoding]::ASCII.GetString($raw)
if (!$binary.Contains($id)) { throw 'Incorrect storage identifier' }
foreach ($dir in @($HOME, $PWD.Path)) {
  foreach ($codec in @([Text.Encoding]::UTF8, [Text.Encoding]::Unicode)) {
    if ($codec.GetString($raw).Contains($dir)) { throw 'Local build path found in executable' }
  }
}
if ($Personal) { return }

# Allowlist only. Never enumerate the working folder, user backups or old releases.
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zipPath = Join-Path $PWD 'Folio-Windows-x64.zip'
$zip = [IO.Compression.ZipFile]::Open($zipPath + '.tmp', 'Create')
try {
  [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $exe, 'Folio.exe')
  [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, (Join-Path $PSScriptRoot 'QuickStart.txt'), 'QuickStart.txt')
} finally { $zip.Dispose() }
Move-Item -LiteralPath ($zipPath + '.tmp') -Destination $zipPath -Force
Get-Item -LiteralPath $zipPath | Select-Object Name,Length
