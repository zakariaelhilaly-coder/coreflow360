[CmdletBinding()]
param(
  [string]$Tooling = 'C:/Users/zakar/OneDrive/Bureau/Q-NEXUS-tooling',
  [string]$Runtime = 'D:/Q-NEXUS-runtime-013',
  [string]$Dependencies = 'C:/Users/zakar/OneDrive/Bureau/Q-NEXUS-recette-012/node_modules',
  [switch]$DatabaseOnly,
  [switch]$NoBrowser
)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
if ((Get-Item (Split-Path -Qualifier $Runtime)).FullName -eq (Get-Item (Split-Path -Qualifier $env:SystemDrive)).FullName) {
  throw 'Use the separate data drive for the demonstration runtime.'
}
$bin = Join-Path $Tooling 'pg17-cli/pgsql/bin'
$pg = Join-Path $bin 'psql.exe'
$ctl = Join-Path $bin 'pg_ctl.exe'
$pythonHome = Join-Path $Runtime 'python-env'
$python = Join-Path $pythonHome 'Scripts/python.exe'
if (!$DatabaseOnly -and !(Test-Path $python)) {
  $null = New-Item -ItemType Directory -Path $Runtime -Force
  & robocopy (Join-Path $Tooling 'msa009-python') $pythonHome /E /R:0 /W:0 /NFL /NDL /NJH /NJS /NP
  if ($LASTEXITCODE -ge 8) { throw 'Could not copy the existing local Python environment.' }
}
if ($DatabaseOnly) { $python = Join-Path $Tooling 'msa009-python/Scripts/python.exe' }
foreach ($path in $pg,$ctl,$python) { if (!(Test-Path $path)) { throw "Missing local tool: $path" } }
$dir = New-Item -ItemType Directory -Path $Runtime -Force
$cluster = Join-Path $dir.FullName 'pg-data'
$ready = Join-Path $dir.FullName 'database-ready'
$started = $false
$oldClientEncoding = $env:PGCLIENTENCODING
$env:PGCLIENTENCODING = 'UTF8'
$log = Join-Path $dir.FullName 'database-setup.log'
$pgArgs = @('-X','-h','127.0.0.1','-p','55483','-U','qnexus_local','-d','postgres','-v','ON_ERROR_STOP=1')
function Run-SqlFile([string]$File) {
  $ErrorActionPreference = 'Continue'
  & $pg @pgArgs -f $File *>> $log
  if ($LASTEXITCODE) { throw "Local database setup failed for $(Split-Path $File -Leaf). See $log." }
}
try {
  if (!(Test-Path $ready)) {
    if (Test-Path $cluster) { throw 'An incomplete demonstration cluster exists. Use a fresh runtime directory; existing data was preserved.' }
    & (Join-Path $bin 'initdb.exe') -D $cluster -U qnexus_local --auth=trust --no-locale --encoding=UTF8 *> $log
    if ($LASTEXITCODE) { throw 'Local PostgreSQL initialization failed.' }
  }
  & $ctl -D $cluster status *> $null
  if ($LASTEXITCODE) {
    $params = '-D "{0}" -l "{1}" -o "-h 127.0.0.1 -p 55483" -w start' -f $cluster,(Join-Path $Runtime 'postgres.log')
    $start = Start-Process -FilePath $ctl -ArgumentList $params -WindowStyle Hidden -PassThru
    if (!$start.WaitForExit(60000) -or $start.ExitCode) { throw 'Local PostgreSQL failed to start.' }
    $started = $true
  }
  $migrations = @(Get-ChildItem (Join-Path $root 'supabase/migrations') -Filter '*.sql' | Sort-Object Name)
  if ($migrations.Count -ne 41) { throw 'This demonstration requires the validated 41 migration files.' }
  if (!(Test-Path $ready)) {
    Run-SqlFile (Join-Path $PSScriptRoot 'soutenance-bootstrap.sql')
    foreach ($migration in $migrations) {
      Run-SqlFile $migration.FullName
      $version = ($migration.Name -split '_',2)[0]
      & $pg @pgArgs -qc "insert into soutenance.migrations values ('$version')" *>> $log
      if ($LASTEXITCODE) { throw 'Could not record the local migration.' }
    }
    Run-SqlFile (Join-Path $root 'supabase/seed.sql')
    $malak = Join-Path $root 'docs/propositions/malak'
    $first = [IO.File]::ReadAllText((Join-Path $malak 'M05_2_plan_surveillance_test.sql'))
    if ($first -notmatch '(?m)^rollback;\s*\z') { throw 'Expected a final rollback in the local Plan scenario.' }
    $first = [regex]::Replace($first,'(?m)^rollback;\s*\z','')
    $composed = $first + [Environment]::NewLine + [IO.File]::ReadAllText((Join-Path $malak 'M06_6B_element7_plan_test.sql'))
    $composed += [Environment]::NewLine + [IO.File]::ReadAllText((Join-Path $malak 'M06_7_recette_integree.sql'))
    $composed += [Environment]::NewLine + 'commit;' + [Environment]::NewLine
    $ax = Join-Path $Runtime 'ax01-local.sql'
    [IO.File]::WriteAllText($ax,$composed)
    Run-SqlFile $ax
    Set-Content -LiteralPath $ready -Value '41 / AX-01'
  }
  $actual = @(& $pg @pgArgs -qAt -c 'select version from soutenance.migrations order by version')
  $expected = @($migrations | ForEach-Object { ($_.Name -split '_',2)[0] })
  if ($LASTEXITCODE -or ($actual -join '|') -cne ($expected -join '|')) { throw 'Local migration history mismatch.' }
  "PostgreSQL local: $($actual.Count) migrations; AX-01 loaded."
  if ($DatabaseOnly) { return }

  $snapshotFile = Join-Path $PSScriptRoot 'soutenance-plan.sql'
  if (Test-Path $snapshotFile) {
    & $pg @pgArgs -qAt -o (Join-Path $root 'public/ax01-plan-local.json') -f $snapshotFile
    if ($LASTEXITCODE) { throw 'Could not export the local Plan snapshot.' }
  }
  $nodeModules = Join-Path $root 'node_modules'
  if (!(Test-Path $nodeModules)) { New-Item -ItemType Junction -Path $nodeModules -Target $Dependencies | Out-Null }
  $node = (Get-Command node.exe).Source
  $vite = Join-Path $nodeModules 'vite/bin/vite.js'
  if (!(Test-Path $vite)) { throw 'Reuse installed Vite dependencies with -Dependencies.' }
  function Wait-Http([string]$Address,[System.Diagnostics.Process]$Process) {
    foreach ($attempt in 1..30) {
      if ($Process.HasExited) { throw "Local service terminated: $Address" }
      try {
        $response = Invoke-WebRequest $Address -UseBasicParsing -TimeoutSec 2
        if ($response.StatusCode -eq 200) { return }
      } catch {}
      Start-Sleep -Seconds 1
    }
    throw "Local service unavailable: $Address"
  }
  $token = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
  $previousToken = $env:MSA_ENGINE_TOKEN
  try {
    $env:MSA_ENGINE_TOKEN = $token
    $engine = Start-Process -FilePath $python -ArgumentList ('-B "{0}"' -f (Join-Path $root 'backend/msa-python/server.py')) -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $Runtime 'msa-out.log') -RedirectStandardError (Join-Path $Runtime 'msa-error.log')
  } finally { $env:MSA_ENGINE_TOKEN = $previousToken }
  $web = $null
  try {
    Wait-Http 'http://127.0.0.1:8181/health' $engine
    $sample = Invoke-RestMethod 'http://127.0.0.1:8181/v1/analyze' -Method Post -ContentType 'application/json' -Headers @{Authorization="Bearer $token"} -Body '{"method":"biais","values":[12,12.01,11.99,12.02,11.98],"reference":12}'
    if (!$sample.engine -or !$sample.result) { throw 'The local Python engine did not return an analysis.' }
    'Local Python MSA: synthetic authenticated calculation passed.'
    $previousTmpdir = $env:TMPDIR
    $previousTemp = $env:TEMP
    $previousTmp = $env:TMP
    $previousShowcase = $env:QNEXUS_LOCAL_SHOWCASE
    $previousCache = $env:QNEXUS_VITE_CACHE
    try {
      $env:TMPDIR = $Runtime; $env:TEMP = $Runtime; $env:TMP = $Runtime
      $env:QNEXUS_LOCAL_SHOWCASE = '1'; $env:QNEXUS_VITE_CACHE = Join-Path $Runtime 'vite-cache'
      $web = Start-Process -FilePath $node -ArgumentList ('"{0}" --config vite.command-center-preview.config.ts --host 127.0.0.1 --port 4196 --strictPort' -f $vite) -WorkingDirectory $root -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $Runtime 'vite-out.log') -RedirectStandardError (Join-Path $Runtime 'vite-error.log')
    } finally { $env:TMPDIR=$previousTmpdir; $env:TEMP=$previousTemp; $env:TMP=$previousTmp; $env:QNEXUS_LOCAL_SHOWCASE=$previousShowcase; $env:QNEXUS_VITE_CACHE=$previousCache }
    Wait-Http 'http://127.0.0.1:4196/espace' $web
    'Q-NEXUS local: http://127.0.0.1:4196/espace'
    if (!$NoBrowser) { Start-Process 'http://127.0.0.1:4196/espace' }
    Write-Host 'Keep this PowerShell window open. Press Enter to stop the demonstration services.'
    $null = Read-Host
  } finally {
    if ($web -and !$web.HasExited) { Stop-Process -Id $web.Id }
    if ($engine -and !$engine.HasExited) { Stop-Process -Id $engine.Id }
  }
} finally {
  if ($started) { & $ctl -D $cluster -m fast -w stop *> (Join-Path $Runtime 'postgres-stop.log') }
  $env:PGCLIENTENCODING = $oldClientEncoding
}
