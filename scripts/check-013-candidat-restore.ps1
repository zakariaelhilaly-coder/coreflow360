[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$BackupDirectory,
  [ValidatePattern('^supabase/postgres:17\.[0-9.]+$')]
  [string]$Image = 'supabase/postgres:17.12.0.006',
  [switch]$PpapDelivery
)
$ErrorActionPreference = 'Stop'
$backup = (Resolve-Path -LiteralPath $BackupDirectory).Path
$private = [IO.Path]::GetFullPath((Join-Path $env:LOCALAPPDATA 'QNexus0131'))
if (!$backup.StartsWith($private + [IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase) -or
    $backup.Contains(',') -or ((Get-Item -LiteralPath $backup).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
  throw 'Use a private backup directory without commas.'
}
$r = Get-Content -LiteralPath (Join-Path $backup 'backup-receipt.json') -Raw | ConvertFrom-Json
$baselineCount = if ($PpapDelivery) { 41 } else { 29 }
$baseline = @(Get-ChildItem (Join-Path $PSScriptRoot '../supabase/migrations') -Filter '*.sql' |
  Sort-Object Name | Select-Object -First $baselineCount | ForEach-Object { ($_.Name -split '_',2)[0] })
if ($r.projectRef -cne 'vhctztszenvqumicitxm' -or $baseline.Count -ne $baselineCount -or
    ($baseline -join '|') -cne (@($r.history) -join '|') -or [int]$r.serverVersion -lt 170000 -or [int]$r.serverVersion -ge 180000) {
  throw 'Unexpected backup provenance or migration history.'
}
foreach ($file in 'database.dump','roles.sql','storage.csv') {
  if ((Get-FileHash -LiteralPath (Join-Path $backup $file)).Hash -cne $r.hashes.$file) {
    throw 'Backup checksum mismatch.'
  }
}
$work = New-Item -ItemType Directory (Join-Path $backup ('restore-docker-' + [guid]::NewGuid().ToString('N')))
$container = $work.Name
$log = Join-Path $work.FullName 'docker.log'

function Invoke-Docker {
  param([Parameter(Mandatory)][string[]]$ArgumentList)
  $ErrorActionPreference = 'Continue'
  $result = & docker @ArgumentList 2>> $log
  if ($LASTEXITCODE) { throw "Docker step '$($ArgumentList[0])' failed. See the private restoration log." }
  $result
}

function Read-Database {
  param([Parameter(Mandatory)][string]$Sql)
  Invoke-Docker @('exec',$container,'psql','-XqAt','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','postgres','-c',$Sql)
}

function Get-Statements {
  param([string]$Path,[string]$Pattern)
  [regex]::Matches([IO.File]::ReadAllText($Path), $Pattern) | ForEach-Object { $_.Value.Trim() }
}

function Normalize-PolicyRoles {
  param([string[]]$Statements)
  foreach ($statement in $Statements) {
    [regex]::Replace($statement, '^(CREATE POLICY [^\r\n]*? TO )([a-z_][a-z_0-9]*(?:, [a-z_][a-z_0-9]*)+)(?= USING| WITH CHECK|;)', {
      param($match)
      [string[]]$roles = $match.Groups[2].Value -split ', '
      [Array]::Sort($roles, [StringComparer]::Ordinal)
      $match.Groups[1].Value + ($roles -join ', ')
    })
  }
}

function Get-DataFingerprints {
  param([string]$Path)
  $sql = [IO.File]::ReadAllText($Path)
  $encoding = [Text.UTF8Encoding]::new($false)
  $hasher = [Security.Cryptography.SHA256]::Create()
  try {
    foreach ($copy in [regex]::Matches($sql, '(?m)^COPY (?<table>.+?) FROM stdin;\r?\n(?<rows>[\s\S]*?)^\\\.\r?$')) {
      [string[]]$rows = @($copy.Groups['rows'].Value -split '\r?\n' | Select-Object -SkipLast 1)
      [Array]::Sort($rows, [StringComparer]::Ordinal)
      $hash = [BitConverter]::ToString($hasher.ComputeHash($encoding.GetBytes(($rows -join "`n"))))
      "$($copy.Groups['table'].Value):$($rows.Count):$hash"
    }
  } finally { $hasher.Dispose() }
}

$created = $false
try {
  if ($env:DOCKER_HOST) { throw 'Unset DOCKER_HOST and select a local Docker Desktop context.' }
  $endpoint = Invoke-Docker @('context','inspect','--format','{{.Endpoints.docker.Host}}')
  if ($endpoint -notmatch '^npipe:////\./pipe/docker(?:_engine|DesktopLinuxEngine)$') {
    throw 'Select a local Windows Docker Desktop context.'
  }
  $imageDigest = Invoke-Docker @('image','inspect','--format','{{index .RepoDigests 0}}',$Image)
  $boot = 'set -eu; initdb -D /tmp/qnexus-pg -U supabase_admin --auth=trust --no-locale --encoding=UTF8; exec postgres -D /tmp/qnexus-pg -c listen_addresses= -c wal_level=logical -c max_logical_replication_workers=0'
  Invoke-Docker @('run','-d','--rm','--name',$container,'--network','none','--no-healthcheck',
    '--user','postgres','--mount',"type=bind,source=$backup,target=/backup,readonly",
    '--entrypoint','sh',$imageDigest,'-c',$boot) | Out-Null
  $created = $true
  try {
    Invoke-Docker @('exec',$container,'sh','-ec','for i in $(seq 1 60); do pg_isready -q -U supabase_admin -d postgres && exit 0; sleep 1; done; exit 1') | Out-Null
  } catch {
    Invoke-Docker @('logs',$container) | Add-Content -LiteralPath $log
    throw
  }
  $version = [int](Read-Database 'show server_version_num')
  if ($version -lt 170000 -or $version -ge 180000) { throw 'PostgreSQL 17 required.' }
  $toc = @(Invoke-Docker @('exec',$container,'pg_restore','--list','/backup/database.dump'))
  $extensions = @($toc | ForEach-Object { if ($_ -match '^\d+; \d+ \d+ EXTENSION - (\S+)') { $Matches[1] } })
  $available = @(Read-Database 'select name from pg_available_extensions')
  if ('supabase_vault' -cnotin $extensions -or @($extensions | Where-Object { $_ -cnotin $available }).Count) {
    throw 'An archived PostgreSQL extension is missing from the image.'
  }

  $load = 'set -eu; sed -e ''s/\r$//'' -e ''/^CREATE ROLE supabase_admin;$/d'' /backup/roles.sql > /tmp/roles.sql; psql -Xq -v ON_ERROR_STOP=1 --single-transaction -U supabase_admin -d postgres -f /tmp/roles.sql; pg_restore --exit-on-error --single-transaction -U supabase_admin -d postgres /backup/database.dump'
  Invoke-Docker @('exec',$container,'sh','-ec',$load) | Out-Null

  $versions = @(Read-Database 'select version from supabase_migrations.schema_migrations order by version')
  if (($versions -join '|') -cne ($baseline -join '|')) { throw 'Restored migration history mismatch.' }
  $objects = @(Read-Database 'select count(*) from storage.objects')[0]
  $inventory = @(Invoke-Docker @('exec',$container,'psql','-Xq','--csv','-v','ON_ERROR_STOP=1','-U','supabase_admin',
    '-d','postgres','-c','select bucket_id,name,metadata from storage.objects order by bucket_id,name') | ConvertFrom-Csv)
  $source = @(Import-Csv -LiteralPath (Join-Path $backup 'storage.csv'))
  if ([int]$objects -ne [int]$r.storageObjects -or $inventory.Count -ne $source.Count -or
      (Compare-Object @($source | ConvertTo-Csv -NoTypeInformation) @($inventory | ConvertTo-Csv -NoTypeInformation) -CaseSensitive)) {
    throw 'Restored Storage metadata mismatch.'
  }
  $installed = @(Read-Database 'select extname from pg_extension')
  if (@($extensions | Where-Object { $_ -cnotin $installed }).Count) { throw 'Restored extension missing.' }

  $export = 'set -eu; pg_restore --data-only -f /tmp/source-data.sql /backup/database.dump; pg_dump -U supabase_admin --data-only -f /tmp/restored-data.sql postgres; pg_restore --schema-only -f /tmp/source-schema.sql /backup/database.dump; pg_dump -U supabase_admin --schema-only -f /tmp/restored-schema.sql postgres; pg_dumpall -U supabase_admin --roles-only --no-role-passwords -f /tmp/restored-roles.sql'
  Invoke-Docker @('exec',$container,'sh','-ec',$export) | Out-Null
  foreach ($file in 'source-data.sql','restored-data.sql','source-schema.sql','restored-schema.sql','restored-roles.sql') {
    Invoke-Docker @('cp',"${container}:/tmp/$file",(Join-Path $work.FullName $file)) | Out-Null
  }
  $sourceData = Join-Path $work.FullName 'source-data.sql'
  $targetData = Join-Path $work.FullName 'restored-data.sql'
  $data = @(Get-DataFingerprints $sourceData)
  $restoredData = @(Get-DataFingerprints $targetData)
  $expectedTables = @($toc | Where-Object { $_ -match '^\d+; \d+ \d+ TABLE DATA ' }).Count
  if ($data.Count -ne $expectedTables -or !$restoredData.Count -or
      (Compare-Object $data $restoredData -CaseSensitive)) { throw 'Restored table data mismatch.' }
  $sequences = '(?m)^SELECT pg_catalog\.setval\(.+?;\r?$'
  if (Compare-Object @(Get-Statements $sourceData $sequences) @(Get-Statements $targetData $sequences) -CaseSensitive) {
    throw 'Restored sequence state mismatch.'
  }
  $rls = '(?m)^(?:CREATE POLICY [\s\S]*?;|ALTER TABLE [^\r\n]+ ROW LEVEL SECURITY;)\r?$'
  $sourceRls = @(Normalize-PolicyRoles (Get-Statements (Join-Path $work.FullName 'source-schema.sql') $rls))
  $targetRls = @(Normalize-PolicyRoles (Get-Statements (Join-Path $work.FullName 'restored-schema.sql') $rls))
  $policies = @($toc | Where-Object { $_ -match '^\d+; \d+ \d+ POLICY ' }).Count
  $rlsTables = @($toc | Where-Object { $_ -match '^\d+; \d+ \d+ ROW SECURITY ' }).Count
  if (@($sourceRls | Where-Object { $_ -clike 'CREATE POLICY *' }).Count -ne $policies -or
      [int](Read-Database 'select count(*) from pg_class where relrowsecurity') -ne $rlsTables -or
      (Compare-Object $sourceRls $targetRls -CaseSensitive)) { throw 'Restored RLS definitions mismatch.' }
  $roleStatements = '(?m)^(?:CREATE ROLE |ALTER ROLE |GRANT ).+?;\r?$'
  $sourceRoles = @(Get-Statements (Join-Path $backup 'roles.sql') $roleStatements)
  $targetRoles = @(Get-Statements (Join-Path $work.FullName 'restored-roles.sql') $roleStatements)
  if (!$sourceRoles.Count -or (Compare-Object $sourceRoles $targetRoles -CaseSensitive)) {
    throw 'Restored roles, attributes or memberships mismatch.'
  }

  $proof = @{projectRef=$r.projectRef; success=$true; archiveHash=$r.hashes.'database.dump'; historyCount=$versions.Count
    storageObjects=[int]$objects; tablesVerified=$data.Count; policies=$policies; rlsTables=$rlsTables
    roleCount=@($sourceRoles | Where-Object { $_ -clike 'CREATE ROLE *' }).Count; image=$imageDigest
    verifiedAt=[DateTimeOffset]::UtcNow.ToString('o')}
  $proof | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $backup 'restore-receipt.json') -Encoding utf8
  $proof.Remove('archiveHash')
  $proof.Remove('verifiedAt')
  [pscustomobject]$proof
} finally {
  if ($created) { Invoke-Docker @('stop','--time','10',$container) | Out-Null }
}
