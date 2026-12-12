[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$BackupDirectory,
  [Parameter(Mandatory)][string]$PgBin,
  [Parameter(Mandatory)][string]$Supabase,
  [Parameter(Mandatory)][string]$RootCertificate,
  [switch]$ExclusiveWindowConfirmed,
  [switch]$FinalAuthorizationConfirmed, [switch]$PpapDelivery, [securestring]$DatabasePassword
)
$ErrorActionPreference = 'Stop'
if (!$ExclusiveWindowConfirmed -or !$FinalAuthorizationConfirmed) {
  throw 'Final authorization and the exclusive q-nexus-test window are both required.'
}
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$cli = (Resolve-Path -LiteralPath $Supabase).Path
$target = 'vhctztszenvqumicitxm'
if ((Get-Content (Join-Path $root 'supabase/.temp/project-ref') -Raw).Trim() -cne $target) { throw 'Unexpected target.' }
$password = if ($DatabasePassword) { $DatabasePassword } else { Read-Host 'q-nexus-test PostgreSQL password' -AsSecureString }
$previous = [Environment]::GetEnvironmentVariable('SUPABASE_DB_PASSWORD','Process')
try {
  $check = Join-Path $PSScriptRoot 'precontrole-013-candidat.ps1'
  $options = @{PgBin=$PgBin;BackupDirectory=$BackupDirectory;RootCertificate=$RootCertificate
    PoolerHost='aws-0-eu-west-1.pooler.supabase.com';DatabasePassword=$password;ExclusiveWindowConfirmed=$true;PpapDelivery=$PpapDelivery}
  & $check -Phase VerifyBaseline @options
  if ((Get-Content (Join-Path $root 'supabase/.temp/project-ref') -Raw).Trim() -cne $target) { throw 'Unexpected target.' }
  $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($password)
  try { $env:SUPABASE_DB_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
  Push-Location $root
  try {
    $ErrorActionPreference = 'Continue'
    if ($PpapDelivery) { & $cli db push "--remote=$target" --yes } else { & $cli db push "--remote=$target" }
    $code = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = 'Stop'
    Pop-Location
  }
  if ($code -ne 0) { throw "Application failed (exit code $code). Stop and inspect the migration registry." }
  & $check -Phase VerifyApplied @options
} finally {
  [Environment]::SetEnvironmentVariable('SUPABASE_DB_PASSWORD',$previous,'Process')
  if (!$DatabasePassword) { $password.Dispose() }
}
