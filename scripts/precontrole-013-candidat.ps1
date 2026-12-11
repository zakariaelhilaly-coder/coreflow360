[CmdletBinding()]
param(
  [Parameter(Mandatory)][ValidateSet('Backup','DryRun','VerifyBaseline','VerifyApplied')][string]$Phase,
  [Parameter(Mandatory)][string]$PgBin,
  [Parameter(Mandatory)][string]$BackupDirectory,
  [string]$Supabase,
  [string]$PoolerHost,
  [string]$RootCertificate,
  [securestring]$DatabasePassword,
  [switch]$ExclusiveWindowConfirmed, [switch]$PpapDelivery
)
$ErrorActionPreference = 'Stop'
$target = 'vhctztszenvqumicitxm'
$candidate = if ($PpapDelivery) { 'a4a5e10fb03de96b589f70f37c45aaf78ec7c6c8' } else { 'c1d7bcafd4745cc4d1c3957fb04c8f2c81ad0d0b' }
$baselineCount = if ($PpapDelivery) { 41 } else { 29 }
$candidateCount = if ($PpapDelivery) { 44 } else { 41 }
if (!$ExclusiveWindowConfirmed) { throw 'The exclusive q-nexus-test window is required.' }
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$gitDir = git -C $root rev-parse --absolute-git-dir
$common = git -C $root rev-parse --path-format=absolute --git-common-dir
if ($LASTEXITCODE -or !$gitDir -or $gitDir -eq $common) { throw 'Use the isolated Git worktree.' }
$local = @(Get-ChildItem (Join-Path $root 'supabase/migrations') -Filter '*.sql' | Sort-Object Name | ForEach-Object Name)
$pinned = @(git -C $root ls-tree -r --name-only $candidate -- supabase/migrations |
  Where-Object { $_ -clike '*.sql' } | ForEach-Object { Split-Path $_ -Leaf })
if ($LASTEXITCODE -or $pinned.Count -ne $candidateCount -or ($local -join '|') -cne ($pinned -join '|')) {
  throw 'Unexpected migration set for the integrated candidate.'
}
git -C $root diff --quiet $candidate -- supabase/migrations
if ($LASTEXITCODE) { throw 'Migration content differs from the integrated candidate.' }
$pending = @($pinned | Select-Object -Skip $baselineCount)
$expected = @($pinned | Select-Object -First $baselineCount | ForEach-Object { ($_ -split '_', 2)[0] })
$remoteExpected = if ($Phase -eq 'VerifyApplied') {
  @($pinned | ForEach-Object { ($_ -split '_', 2)[0] })
} else { $expected }
$backup = (Resolve-Path -LiteralPath $BackupDirectory).Path
$privateRoot = [IO.Path]::GetFullPath((Join-Path $env:LOCALAPPDATA 'QNexus0131'))
if (!$backup.StartsWith($privateRoot + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
  throw 'Use a dedicated directory below LOCALAPPDATA/QNexus0131 outside Git and OneDrive.'
}
if ((Get-Item -LiteralPath $backup).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Backup directory must not be a reparse point.' }
$receiptPath = Join-Path $backup 'backup-receipt.json'
$restorePath = Join-Path $backup 'restore-receipt.json'
$artifactPaths = @('database.dump','roles.sql','storage.csv')
function Assert-Target {
  $ref = Join-Path $root 'supabase/.temp/project-ref'
  if (!(Test-Path -LiteralPath $ref) -or (Get-Content -LiteralPath $ref -Raw).Trim() -cne $target) {
    throw 'The worktree must be linked exclusively to q-nexus-test.'
  }
}
function Read-History {
  Assert-Target
  $result = & (Join-Path $PgBin 'psql.exe') -X -w -qAt -v ON_ERROR_STOP=1 -c 'select version from supabase_migrations.schema_migrations order by version' 2>$null
  if ($LASTEXITCODE -or (@($result) -join '|') -cne ($remoteExpected -join '|')) {
    throw "Remote history does not match the exact $($remoteExpected.Count) expected migrations."
  }
  @($result)
}
Assert-Target
if ($Phase -eq 'Backup') {
  if (@(Get-ChildItem -LiteralPath $backup -Force).Count) { throw 'Use an empty private backup directory.' }
} else {
  $receipt = Get-Content -LiteralPath $receiptPath -Raw | ConvertFrom-Json
  $restored = Get-Content -LiteralPath $restorePath -Raw | ConvertFrom-Json
  if ($receipt.projectRef -cne $target -or !$restored.success -or $restored.projectRef -cne $target -or
      ($expected -join '|') -cne (@($receipt.history) -join '|') -or $restored.historyCount -ne $baselineCount -or
      $restored.archiveHash -cne $receipt.hashes.'database.dump') {
    throw 'A successful restoration of this q-nexus-test archive is required.'
  }
  foreach ($name in $artifactPaths) {
    if ((Get-FileHash -LiteralPath (Join-Path $backup $name)).Hash -cne $receipt.hashes.$name) {
      throw 'Backup integrity mismatch.'
    }
  }
  if ([int]$receipt.storageObjects -gt 0) {
    $storage = Get-Content -LiteralPath (Join-Path $backup 'storage-receipt.json') -Raw | ConvertFrom-Json
    if ($storage.projectRef -cne $target -or $storage.inventoryHash -cne $receipt.hashes.'storage.csv' -or
      [int]$storage.verifiedObjects -ne [int]$receipt.storageObjects) { throw 'The separate Storage copy must be verified.' }
  }
}
if ($PoolerHost -and $PoolerHost -cnotmatch '^[a-z0-9-]+\.pooler\.supabase\.com$') { throw 'Invalid Supabase session pooler hostname.' }
if (!$RootCertificate) { throw 'Export the q-nexus-test CA from the project dashboard.' }
$cert = (Resolve-Path -LiteralPath $RootCertificate).Path
$password = if ($DatabasePassword) { $DatabasePassword } else { Read-Host 'q-nexus-test PostgreSQL password' -AsSecureString }
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($password)
$settings = @{
  PGHOST = if ($PoolerHost) { $PoolerHost } else { "db.$target.supabase.co" }
  PGUSER = if ($PoolerHost) { "postgres.$target" } else { 'postgres' }
  PGPORT = '5432'; PGDATABASE = 'postgres'; PGSSLMODE = 'verify-full'; PGSSLROOTCERT = $cert
  PGCONNECT_TIMEOUT = '10'; PGOPTIONS = '-c default_transaction_read_only=on'
  PGSERVICE = $null; PGSERVICEFILE = $null; PGHOSTADDR = $null
  PGPASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
}
[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
$old = @{}
try {
  foreach ($name in $settings.Keys) {
    $old[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
    [Environment]::SetEnvironmentVariable($name, $settings[$name], 'Process')
  }
  Assert-Target
  $history = @(Read-History)
  if ($Phase -eq 'Backup') {
    & (Join-Path $PgBin 'pg_dump.exe') -w --format=custom --file (Join-Path $backup 'database.dump') 2>$null
    if ($LASTEXITCODE) { throw 'Database archive failed. Check tool version, rights and target locally.' }
    Assert-Target
    & (Join-Path $PgBin 'pg_dumpall.exe') -w --roles-only --no-role-passwords --file (Join-Path $backup 'roles.sql') 2>$null
    if ($LASTEXITCODE) { throw 'Role backup failed.' }
    Assert-Target
    $psql = Join-Path $PgBin 'psql.exe'
    & $psql -w -X -q --csv -v ON_ERROR_STOP=1 -o (Join-Path $backup 'storage.csv') -c 'select bucket_id,name,metadata from storage.objects order by bucket_id,name' 2>$null
    if ($LASTEXITCODE) { throw 'Storage inventory failed.' }
    Assert-Target
    $version = & $psql -w -XqAt -v ON_ERROR_STOP=1 -c 'show server_version_num' 2>$null
    if ($LASTEXITCODE -or $version -notmatch '^\d+$') { throw 'Version check failed.' }
    $hashes = @{}
    foreach ($name in $artifactPaths) { $hashes[$name] = (Get-FileHash -LiteralPath (Join-Path $backup $name)).Hash }
    $count = @(Import-Csv -LiteralPath (Join-Path $backup 'storage.csv')).Count
    @{projectRef=$target; history=$history; hashes=$hashes; storageObjects=$count; serverVersion=$version
      checkedAt=[DateTimeOffset]::UtcNow.ToString('o')} | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $receiptPath -Encoding utf8
    [pscustomobject]@{ Target=$target; HistoryCount=$history.Count; Archived=$true; StorageObjects=$count }
  } elseif ($Phase -in 'VerifyBaseline','VerifyApplied') {
    [pscustomobject]@{Target=$target;HistoryVerified=$true;HistoryCount=$history.Count;Phase=$Phase}
  } else {
    if (!$Supabase) { throw 'Provide the verified CLI executable.' }
    $cli = (Resolve-Path -LiteralPath $Supabase).Path
    $oldCli = [Environment]::GetEnvironmentVariable('SUPABASE_DB_PASSWORD', 'Process')
    Push-Location $root
    try {
      Assert-Target
      [Environment]::SetEnvironmentVariable('SUPABASE_DB_PASSWORD', $settings.PGPASSWORD, 'Process')
      $previousPreference = $ErrorActionPreference
      try {
        # Windows PowerShell 5.1 wraps native stderr lines in ErrorRecord.
        $ErrorActionPreference = 'Continue'
        $cliOutput = @(& $cli db push "--remote=$target" --dry-run --output-format json 2>&1)
        $exitCode = $LASTEXITCODE
      } finally {
        $ErrorActionPreference = $previousPreference
      }
      if ($exitCode -ne 0) { throw "CLI dry-run failed (exit code $exitCode). Check the local link and CLI authentication." }
      $json = @($cliOutput | Where-Object { $_ -isnot [System.Management.Automation.ErrorRecord] }) -join [Environment]::NewLine
      try {
        $result = ConvertFrom-Json -InputObject $json -ErrorAction Stop
      } catch {
        throw 'CLI dry-run did not return valid JSON on stdout.'
      }
      if ($result.target.project_ref -cne $target -or @($result.seeds | Where-Object { $_ }).Count -or
          @($result.roles | Where-Object { $_ }).Count -or (@($result.migrations) -join '|') -cne ($pending -join '|')) {
        throw 'Dry-run did not return the exact target and the ordered candidate migrations.'
      }
      if (@($cliOutput | Where-Object { $_ -is [System.Management.Automation.ErrorRecord] }).Count) {
        Write-Warning 'The CLI wrote diagnostics to stderr. Exit code and dry-run JSON were verified.'
      }
      [pscustomobject]@{ Target=$target; DryRunOnly=$true; HistoryCount=$history.Count; Pending=$pending }
    } finally {
      [Environment]::SetEnvironmentVariable('SUPABASE_DB_PASSWORD', $oldCli, 'Process')
      Pop-Location
    }
  }
} finally {
  foreach ($name in $old.Keys) { [Environment]::SetEnvironmentVariable($name, $old[$name], 'Process') }
  $settings.Clear()
  if (!$DatabasePassword) { $password.Dispose() }
}
