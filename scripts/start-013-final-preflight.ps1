[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$BackupDirectory,
  [Parameter(Mandatory)][string]$PgBin,
  [Parameter(Mandatory)][string]$Supabase,
  [Parameter(Mandatory)][string]$RootCertificate,
  [switch]$ExclusiveWindowConfirmed, [switch]$PpapDelivery, [securestring]$DatabasePassword
)
$ErrorActionPreference = 'Stop'
if (!$ExclusiveWindowConfirmed) { throw 'The exclusive q-nexus-test window is required.' }
$backup = (Resolve-Path -LiteralPath $BackupDirectory).Path
$private = Join-Path $env:LOCALAPPDATA 'QNexus0131'
if (!$backup.StartsWith($private + [IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase) -or
    $backup -eq (Join-Path $private 'cloud-0131')) { throw 'Use a new private backup directory.' }
$old = Join-Path $private 'cloud-0131'
$priorReceipt = Get-Content -LiteralPath (Join-Path $old 'storage-receipt.json') -Raw | ConvertFrom-Json
if ($priorReceipt.projectRef -cne 'vhctztszenvqumicitxm' -or
    $priorReceipt.inventoryHash -cne (Get-FileHash -LiteralPath (Join-Path $old 'storage.csv')).Hash) {
  throw 'Prior Storage inventory is not verified.'
}
$copies = Get-Content -LiteralPath $priorReceipt.manifest -Raw | ConvertFrom-Json
$priorDirectory = Split-Path $priorReceipt.manifest
if ($copies.Count -ne [int]$priorReceipt.verifiedObjects -or !$priorDirectory.StartsWith($old + [IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)) {
  throw 'Prior Storage manifest is not verified.'
}
$password = if ($DatabasePassword) { $DatabasePassword } else { Read-Host 'q-nexus-test PostgreSQL password' -AsSecureString }
try {
  $options = @{PgBin=$PgBin;BackupDirectory=$backup;Supabase=$Supabase;RootCertificate=$RootCertificate
    PoolerHost='aws-0-eu-west-1.pooler.supabase.com';DatabasePassword=$password;ExclusiveWindowConfirmed=$true;PpapDelivery=$PpapDelivery}
  & (Join-Path $PSScriptRoot 'precontrole-013-candidat.ps1') -Phase Backup @options
  $receipt = Get-Content -LiteralPath (Join-Path $backup 'backup-receipt.json') -Raw | ConvertFrom-Json
  if ([int]$receipt.storageObjects -gt 0) {
    if ($receipt.hashes.'storage.csv' -cne $priorReceipt.inventoryHash) {
      throw 'Storage has changed. Verify the current objects separately before continuing with restore and dry-run.'
    }
    $inbox = New-Item -ItemType Directory -Path (Join-Path $backup 'storage-inbox')
    foreach ($item in $copies) {
      if ($item.file -cnotmatch '^\d{4}\.bin$') { throw 'Unexpected Storage copy path.' }
      $source = Join-Path $priorDirectory $item.file
      if ((Get-FileHash -LiteralPath $source).Hash -cne $item.sha256) { throw 'Prior Storage copy integrity mismatch.' }
      Copy-Item -LiteralPath $source -Destination $inbox.FullName
    }
    & (Join-Path $PSScriptRoot 'check-0131-storage.ps1') -BackupDirectory $backup -Inbox $inbox.FullName -ExclusiveWindowConfirmed
  }
  & (Join-Path $PSScriptRoot 'check-013-candidat-restore.ps1') -BackupDirectory $backup -PpapDelivery:$PpapDelivery
  & (Join-Path $PSScriptRoot 'precontrole-013-candidat.ps1') -Phase DryRun @options
} finally { if (!$DatabasePassword) { $password.Dispose() } }
