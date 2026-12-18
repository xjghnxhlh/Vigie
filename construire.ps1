# Reconstruit VigieServeur.exe (et, si possible, Vigie.exe) avec l'interface du dossier "wwwroot".
# Usage :  powershell -ExecutionPolicy Bypass -File construire.ps1
# Résultat : dossier "sortie" (les exécutables installés ne sont JAMAIS modifiés par ce script).
param(
  [string]$Installe = (Join-Path $env:LOCALAPPDATA 'Programs\Vigie'),
  # Exécutables d'origine servant de base (par défaut : la sauvegarde faite avant la refonte, sinon les exécutables installés)
  [string]$Base = '',
  [string]$Sortie = (Join-Path $PSScriptRoot 'sortie')
)
$ErrorActionPreference = 'Stop'
if (-not $Base) {
  $Base = Join-Path $Installe 'Sauvegarde-avant-redesign'
  if (-not (Test-Path (Join-Path $Base 'VigieServeur.exe'))) { $Base = $Installe }
}
$outils = Join-Path $PSScriptRoot 'outils'
$tmp = Join-Path $env:TEMP 'vigie-build'
if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
New-Item -ItemType Directory -Force $tmp, $Sortie | Out-Null

Write-Host '1/5  Compilation de l''outil de patch...'
dotnet build (Join-Path $outils 'patchres') -c Release -o (Join-Path $tmp 'patchres') --nologo -v q | Out-Null
$patch = Join-Path $tmp 'patchres\patchres.dll'

Write-Host '2/5  Extraction de VigieServeur.exe...'
python -I (Join-Path $outils 'extract_bundle.py') (Join-Path $Base 'VigieServeur.exe') (Join-Path $tmp 'serveur') | Out-Null

Write-Host '3/5  Remplacement de l''interface (wwwroot)...'
$res = Join-Path $tmp 'res'
New-Item -ItemType Directory -Force $res | Out-Null
Copy-Item (Join-Path $PSScriptRoot 'wwwroot') (Join-Path $res 'wwwroot') -Recurse
dotnet $patch (Join-Path $tmp 'serveur\VigieServeur.dll') $res (Join-Path $tmp 'VigieServeur.dll')
dotnet $patch --verify (Join-Path $tmp 'serveur\VigieServeur.dll') (Join-Path $tmp 'VigieServeur.dll')

Write-Host '4/5  Reconstruction de VigieServeur.exe...'
python -I (Join-Path $outils 'rebundle.py') (Join-Path $Base 'VigieServeur.exe') (Join-Path $Sortie 'VigieServeur.exe') "VigieServeur.dll=$(Join-Path $tmp 'VigieServeur.dll')"

Write-Host '5/5  Page "Vigie ne répond pas" de Vigie.exe...'
try {
  python -I (Join-Path $outils 'extract_bundle.py') (Join-Path $Base 'Vigie.exe') (Join-Path $tmp 'client') | Out-Null
  $pc = Join-Path $PSScriptRoot 'page-client'
  # Page « Vigie ne répond pas » + couleurs natives (fond, barre de menu) assorties au thème clair
  $mf = 'VigiePc.MainForm'
  dotnet $patch (Join-Path $tmp 'client\Vigie.dll') - (Join-Path $tmp 'Vigie.dll') `
    --ldstr (Join-Path $pc 'ancien-27.txt') (Join-Path $pc 'nouveau-27.txt') --ldstr (Join-Path $pc 'ancien-28.txt') (Join-Path $pc 'nouveau-28.txt') `
    --rgb $mf '.ctor' 0 243 243 243 `
    --rgb $mf '.cctor' 0 243 243 243 --rgb $mf '.cctor' 1 26 26 26 `
    --rgb "$mf/DarkColors" '.cctor' 0 243 243 243 --rgb "$mf/DarkColors" '.cctor' 1 224 224 224
  python -I (Join-Path $outils 'rebundle.py') (Join-Path $Base 'Vigie.exe') (Join-Path $Sortie 'Vigie.exe') "Vigie.dll=$(Join-Path $tmp 'Vigie.dll')"
} catch {
  Write-Host "   (ignoré : $($_.Exception.Message))"
}
Write-Host "Terminé : $Sortie"
