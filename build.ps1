<#
.SYNOPSIS
  Rebuilds VigieServeur.exe and Vigie.exe with the interface found in "wwwroot".

.DESCRIPTION
  Starts from released executables and only swaps the embedded interface and the client's offline page.
  The compiled code is compared before and after: the build stops if anything else changed.
  The base executables are never modified.

.EXAMPLE
  .\build.ps1 -Base C:\Downloads\vigie

.PARAMETER Base
  Folder that contains VigieServeur.exe and Vigie.exe (from a release, 2.0.0 or later).
.PARAMETER Output
  Destination folder ("dist" by default).
.PARAMETER Version
  Optional version number to write into both executables, e.g. 2.0.1. The client offers to update the
  server when the VigieServeur.exe next to it has a higher number.
#>
param(
  [Parameter(Mandatory)][string]$Base,
  [string]$Output = (Join-Path $PSScriptRoot 'dist'),
  [string]$Version = ''
)
$ErrorActionPreference = 'Stop'
$tools = Join-Path $PSScriptRoot 'tools'
$tmp = Join-Path ([IO.Path]::GetTempPath()) ('vigie-build-' + [guid]::NewGuid().ToString('N'))

# Native commands don't throw on failure in Windows PowerShell: check the exit code every time.
function Invoke-Tool([string]$Command, [string[]]$Arguments) {
  & $Command @Arguments | ForEach-Object { Write-Host "     $_" }
  if ($LASTEXITCODE -ne 0) { throw "$Command failed with exit code $LASTEXITCODE" }
}

foreach ($exe in 'VigieServeur.exe', 'Vigie.exe') {
  if (-not (Test-Path (Join-Path $Base $exe))) { throw "$exe not found in $Base" }
  if ([version](Get-Item (Join-Path $Base $exe)).VersionInfo.FileVersion -lt [version]'2.0.0.0') { throw "$exe in $Base is older than 2.0.0" }
}
New-Item -ItemType Directory -Force $tmp, $Output, "$tmp\server-page", "$tmp\client-page" | Out-Null
try {
  Write-Host '1/4  Building the patcher'
  Invoke-Tool dotnet @('build', (Join-Path $tools 'patchres'), '-c', 'Release', '-o', "$tmp\patchres", '--nologo', '-v', 'q')
  $patch = "$tmp\patchres\patchres.dll"
  $versionArgs = if ($Version) { @('--version', $Version) } else { @() }

  Write-Host '2/4  Unpacking the executables'
  Invoke-Tool python @('-I', "$tools\extract_bundle.py", "$Base\VigieServeur.exe", "$tmp\server")
  Invoke-Tool python @('-I', "$tools\extract_bundle.py", "$Base\Vigie.exe", "$tmp\client")
  Copy-Item (Join-Path $PSScriptRoot 'wwwroot') "$tmp\server-page\wwwroot" -Recurse
  Copy-Item "$tools\client-page\offline.html" "$tmp\client-page\hors-ligne.html"

  $step = 3
  foreach ($part in @(@('VigieServeur', 'server'), @('Vigie', 'client'))) {
    $name, $folder = $part
    Write-Host "$step/4  $name.exe"
    Invoke-Tool dotnet (@($patch, "$tmp\$folder\$name.dll", "$tmp\$folder-page", "$tmp\$name.dll") + $versionArgs)
    Invoke-Tool dotnet @($patch, '--verify', "$tmp\$folder\$name.dll", "$tmp\$name.dll")
    Invoke-Tool python (@('-I', "$tools\rebundle.py", "$Base\$name.exe", "$Output\$name.exe", "$name.dll=$tmp\$name.dll") + $versionArgs)
    $step++
  }
}
finally {
  Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
Get-FileHash (Join-Path $Output '*.exe') -Algorithm SHA256 | Format-Table Hash, @{ n = 'File'; e = { Split-Path $_.Path -Leaf } } -AutoSize
