<#
.SYNOPSIS
  Rebuilds VigieServeur.exe and Vigie.exe with the interface found in "wwwroot".

.DESCRIPTION
  Starts from released executables and only swaps the embedded interface, the client's offline page
  and a few colors. The compiled code of the agent is compared before and after: the build stops if
  anything else changed. The base executables are never modified.

.EXAMPLE
  .\build.ps1 -Base C:\Downloads\vigie

.EXAMPLE
  .\build.ps1 -Base C:\Downloads\vigie-fr -Language fr

.PARAMETER Base
  Folder that contains VigieServeur.exe and Vigie.exe (from a release, 1.2.0 or later).
.PARAMETER Language
  "en" (default) or "fr". Must be the language of the release in -Base: the agent and the interface
  exchange words such as site states.
.PARAMETER Output
  Destination folder ("dist" by default).
.PARAMETER Version
  Optional version number to write into both executables, e.g. 1.2.1.
#>
param(
  [Parameter(Mandatory)][string]$Base,
  [string]$Output = (Join-Path $PSScriptRoot 'dist'),
  [string]$Version = '',
  [ValidateSet('en', 'fr')][string]$Language = 'en'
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
}
New-Item -ItemType Directory -Force $tmp, $Output | Out-Null
try {
  Write-Host '1/4  Building the patcher'
  Invoke-Tool dotnet @('build', (Join-Path $tools 'patchres'), '-c', 'Release', '-o', "$tmp\patchres", '--nologo', '-v', 'q')
  $patch = "$tmp\patchres\patchres.dll"
  $versionArgs = if ($Version) { @('--version', $Version) } else { @() }

  Write-Host '2/4  Unpacking the executables'
  Invoke-Tool python @('-I', "$tools\extract_bundle.py", "$Base\VigieServeur.exe", "$tmp\server")
  Invoke-Tool python @('-I', "$tools\extract_bundle.py", "$Base\Vigie.exe", "$tmp\client")

  $agent = [Text.Encoding]::UTF8.GetString([IO.File]::ReadAllBytes("$tmp\server\VigieServeur.dll"))
  if (-not $agent.Contains("<html lang=""$Language"">")) { throw "The executables in $Base are not in the requested language ($Language)." }

  Write-Host '3/4  VigieServeur.exe: interface'
  New-Item -ItemType Directory -Force "$tmp\resources" | Out-Null
  Copy-Item (Join-Path $PSScriptRoot 'wwwroot') "$tmp\resources\wwwroot" -Recurse
  $offlinePage = "$tools\client-page\offline.html"
  if ($Language -ne 'en') {
    Copy-Item (Join-Path $PSScriptRoot "wwwroot-$Language\*") "$tmp\resources\wwwroot" -Force
    $offlinePage = "$tools\client-page\offline.$Language.html"
  }
  Invoke-Tool dotnet (@($patch, "$tmp\server\VigieServeur.dll", "$tmp\resources", "$tmp\VigieServeur.dll") + $versionArgs)
  Invoke-Tool dotnet @($patch, '--verify', "$tmp\server\VigieServeur.dll", "$tmp\VigieServeur.dll")
  Invoke-Tool python (@('-I', "$tools\rebundle.py", "$Base\VigieServeur.exe", "$Output\VigieServeur.exe", "VigieServeur.dll=$tmp\VigieServeur.dll") + $versionArgs)

  Write-Host '4/4  Vigie.exe: offline page and window colors'
  $form = 'VigiePc.MainForm'
  Invoke-Tool dotnet (@($patch, "$tmp\client\Vigie.dll", '-', "$tmp\Vigie.dll",
    '--page', $form, 'ShowOffline', $offlinePage,
    '--rgb', $form, '.ctor', '0', '243', '243', '243',
    '--rgb', $form, '.cctor', '0', '243', '243', '243', '--rgb', $form, '.cctor', '1', '26', '26', '26',
    '--rgb', "$form/DarkColors", '.cctor', '0', '243', '243', '243', '--rgb', "$form/DarkColors", '.cctor', '1', '224', '224', '224') + $versionArgs)
  Invoke-Tool python (@('-I', "$tools\rebundle.py", "$Base\Vigie.exe", "$Output\Vigie.exe", "Vigie.dll=$tmp\Vigie.dll") + $versionArgs)
}
finally {
  Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue
}
Get-FileHash (Join-Path $Output '*.exe') -Algorithm SHA256 | Format-Table Hash, @{ n = 'File'; e = { Split-Path $_.Path -Leaf } } -AutoSize
