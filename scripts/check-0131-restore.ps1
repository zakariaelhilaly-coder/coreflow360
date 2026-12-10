[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$PgBin,
  [Parameter(Mandatory)][string]$BackupDirectory,
  [ValidateRange(1024,65535)][int]$Port = 55497
)
$ErrorActionPreference = 'Stop'
$backup = (Resolve-Path -LiteralPath $BackupDirectory).Path
$privateRoot = [IO.Path]::GetFullPath((Join-Path $env:LOCALAPPDATA 'QNexus0131'))
if (!$backup.StartsWith($privateRoot + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase) -or
    ((Get-Item -LiteralPath $backup).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
  throw 'Use the private backup directory.'
}
$r = Get-Content -LiteralPath (Join-Path $backup 'backup-receipt.json') -Raw | ConvertFrom-Json
if ($r.projectRef -cne 'vhctztszenvqumicitxm' -or @($r.history).Count -ne 27) { throw 'Unexpected archive provenance.' }
foreach ($name in 'database.dump','roles.sql','storage.csv') {
  if ((Get-FileHash -LiteralPath (Join-Path $backup $name)).Hash -cne $r.hashes.$name) { throw 'Backup integrity mismatch.' }
}
$psql = Join-Path $PgBin 'psql.exe'
$ctl = Join-Path $PgBin 'pg_ctl.exe'
$restore = Join-Path $PgBin 'pg_restore.exe'
$archive = Join-Path $backup 'database.dump'
$client = & $psql --version
if ($LASTEXITCODE -or $client -notmatch 'PostgreSQL\) (\d+)\.' -or [int]$Matches[1] -ne [int][Math]::Floor([int]$r.serverVersion / 10000)) {
  throw 'Use the same PostgreSQL major version and required extensions as the archive.'
}
$work = Join-Path $backup ('restore-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory $work | Out-Null
$roles = Join-Path $backup 'roles.sql'
$bootstrap = 'qnexus_restore'
$rolesSql = [IO.File]::ReadAllText($roles)
$bootstrapDefinition = '(?m)^CREATE ROLE supabase_admin;\r?\n'
if ($rolesSql -match $bootstrapDefinition) {
  # Supabase's original grantor must own the role grants in the disposable cluster.
  $bootstrap = 'supabase_admin'
  $roles = Join-Path $work 'roles-for-restore.sql'
  [IO.File]::WriteAllText($roles, [regex]::Replace($rolesSql, $bootstrapDefinition, ''))
}

$data = Join-Path $work 'cluster'
$pw = Join-Path $work 'initial-password'
$secret = ([guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N'))
[IO.File]::WriteAllText($pw, $secret + [Environment]::NewLine)
try {
  & (Join-Path $PgBin 'initdb.exe') -D $data -U $bootstrap --auth=scram-sha-256 --pwfile=$pw --no-locale --encoding=UTF8 *> (Join-Path $work 'init.log')
  if ($LASTEXITCODE) { throw 'Local initdb failed.' }
} finally { Remove-Item -LiteralPath $pw }
$settings = @{PGHOST='127.0.0.1'; PGPORT=[string]$Port; PGDATABASE='postgres'; PGUSER=$bootstrap; PGPASSWORD=$secret;
  PGSSLMODE='disable'; PGSERVICE=$null; PGSERVICEFILE=$null; PGHOSTADDR=$null; PGOPTIONS=$null; PGCONNECT_TIMEOUT='5'}
$old = @{}
$running = $false
try {
  foreach ($name in $settings.Keys) {
    $old[$name] = [Environment]::GetEnvironmentVariable($name,'Process')
    [Environment]::SetEnvironmentVariable($name,$settings[$name],'Process')
  }
  $start = Start-Process -FilePath $ctl -ArgumentList ('-D "{0}" -l "{1}" -o "-h 127.0.0.1 -p {2} -c max_logical_replication_workers=0" -w start' -f $data,(Join-Path $work 'postgres.log'),$Port) -WindowStyle Hidden -PassThru
  if (!$start.WaitForExit(70000) -or $start.ExitCode) { throw 'Disposable PostgreSQL failed to start.' }
  $running = $true
  & $psql -X -w -v ON_ERROR_STOP=1 -f $roles *> (Join-Path $work 'roles.log')
  if ($LASTEXITCODE) { throw 'Roles restoration failed; inspect the private log locally.' }
  $toc = @(& $restore --list $archive 2>$null)
  if ($LASTEXITCODE -or !$toc.Count) { throw 'Archive table of contents unavailable.' }
  $list = Join-Path $work 'restore.list'
  $toc | Where-Object { $_ -notmatch '^\d+;.*\sSUBSCRIPTION\s' } | Set-Content -LiteralPath $list -Encoding ascii
  & $restore --no-password --exit-on-error --single-transaction --use-list $list --dbname postgres $archive *> (Join-Path $work 'restore.log')
  if ($LASTEXITCODE) { throw 'Archive restoration failed; inspect the private log and extension availability locally.' }
  $versions = @(& $psql -X -w -qAt -v ON_ERROR_STOP=1 -c 'select version from supabase_migrations.schema_migrations order by version' 2>$null)
  if ($LASTEXITCODE -or ($versions -join '|') -cne (@($r.history) -join '|')) { throw 'Restored migration history mismatch.' }
  $storage = & $psql -X -w -qAt -v ON_ERROR_STOP=1 -c 'select count(*) from storage.objects' 2>$null
  if ($LASTEXITCODE -or [int]$storage -ne [int]$r.storageObjects) { throw 'Restored Storage metadata count mismatch.' }
  $restoredInventory = Join-Path $work 'restored-storage.csv'
  & $psql -X -w -q --csv -v ON_ERROR_STOP=1 -o $restoredInventory -c 'select bucket_id,name,metadata from storage.objects order by bucket_id,name' 2>$null
  if ($LASTEXITCODE) { throw 'Restored Storage metadata inventory failed.' }
  $inventoryDiff = Compare-Object (Get-Content -LiteralPath (Join-Path $backup 'storage.csv')) (Get-Content -LiteralPath $restoredInventory) -CaseSensitive
  if ($inventoryDiff) { throw 'Restored Storage metadata mismatch.' }
  @{projectRef=$r.projectRef; success=$true; archiveHash=$r.hashes.'database.dump'; historyCount=$versions.Count
    storageObjects=[int]$storage; verifiedAt=[DateTimeOffset]::UtcNow.ToString('o')} |
    ConvertTo-Json | Set-Content -LiteralPath (Join-Path $backup 'restore-receipt.json') -Encoding utf8
  [pscustomobject]@{Restored=$true; HistoryCount=$versions.Count; StorageMetadataCount=$storage}
} finally {
  if ($running) { & $ctl -D $data -m fast -w stop *> (Join-Path $work 'stop.log') }
  foreach ($name in $old.Keys) { [Environment]::SetEnvironmentVariable($name,$old[$name],'Process') }
  $settings.Clear()
}
