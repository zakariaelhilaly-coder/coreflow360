[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$BackupDirectory,
  [Parameter(Mandatory)][string]$Inbox,
  [switch]$ExclusiveWindowConfirmed
)
$ErrorActionPreference = 'Stop'
$target = 'vhctztszenvqumicitxm'
if (!$ExclusiveWindowConfirmed) { throw 'The exclusive q-nexus-test window is required.' }
$backup = (Resolve-Path -LiteralPath $BackupDirectory).Path
$privateRoot = [IO.Path]::GetFullPath((Join-Path $env:LOCALAPPDATA 'QNexus0131'))
if (!$backup.StartsWith($privateRoot + [IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase) -or
    ((Get-Item -LiteralPath $backup).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
  throw 'Use the private backup directory.'
}
$receipt = Get-Content -LiteralPath (Join-Path $backup 'backup-receipt.json') -Raw | ConvertFrom-Json
$inventory = Join-Path $backup 'storage.csv'
$hash = (Get-FileHash -LiteralPath $inventory).Hash
$objects = @(Import-Csv -LiteralPath $inventory)
if ($receipt.projectRef -cne $target -or $receipt.hashes.'storage.csv' -cne $hash -or
    $objects.Count -ne [int]$receipt.storageObjects) { throw 'Storage inventory mismatch.' }

$source = (Resolve-Path -LiteralPath $Inbox).Path
if (!$source.StartsWith($backup + [IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase) -or
    ((Get-Item -LiteralPath $source).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
  throw 'Use an inbox within the private backup directory.'
}
$files = @(Get-ChildItem -LiteralPath $source -File)
if ($files.Count -ne $objects.Count) { throw 'The inbox must contain exactly the inventoried objects.' }
$pending = [System.Collections.Generic.List[object]]::new()
foreach ($file in $files) {
  if ($file.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Inbox files must not be reparse points.' }
  $pending.Add(@{source=$file.FullName; size=$file.Length; md5=(Get-FileHash -LiteralPath $file.FullName -Algorithm MD5).Hash})
}

$destination = Join-Path $backup ('storage-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $destination | Out-Null
$manifest = @(
  for ($i = 0; $i -lt $objects.Count; $i++) {
    $item = $objects[$i]
    $metadata = $item.metadata | ConvertFrom-Json
    $etag = ([string]$metadata.eTag).Trim('"')
    if ($etag -notmatch '^[0-9a-f]{32}$' -or $null -eq $metadata.size) {
      throw 'A comparable source checksum and size are required.'
    }
    $match = $pending | Where-Object { $_.size -eq [long]$metadata.size -and $_.md5 -eq $etag } | Select-Object -First 1
    if (!$match) { throw "No verified local copy for inventory row $($i + 1)." }
    $file = Join-Path $destination ('{0:D4}.bin' -f ($i + 1))
    Copy-Item -LiteralPath $match.source -Destination $file
    [void]$pending.Remove($match)

    $length = (Get-Item -LiteralPath $file).Length
    if ($length -ne [long]$metadata.size -or (Get-FileHash -LiteralPath $file -Algorithm MD5).Hash -ne $etag) {
      throw "Storage size or ETag mismatch at inventory row $($i + 1)."
    }
    @{bucket=$item.bucket_id; key=$item.name; file=[IO.Path]::GetFileName($file); size=$length
      verifiedETag=$etag; sha256=(Get-FileHash -LiteralPath $file).Hash}
  }
)
ConvertTo-Json -InputObject $manifest -Depth 4 | Set-Content -LiteralPath (Join-Path $destination 'manifest.json') -Encoding utf8
@{projectRef=$target; inventoryHash=$hash; verifiedObjects=$manifest.Count
  manifest=(Join-Path $destination 'manifest.json'); verifiedAt=[DateTimeOffset]::UtcNow.ToString('o')} |
  ConvertTo-Json | Set-Content -LiteralPath (Join-Path $backup 'storage-receipt.json') -Encoding utf8
[pscustomobject]@{Target=$target; VerifiedStorageObjects=$manifest.Count}
