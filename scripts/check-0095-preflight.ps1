[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$Worktree,
  [Parameter(Mandatory)][string]$Supabase,
  [Parameter(Mandatory)][string]$BackupReceipt,
  [Parameter(Mandatory)][string]$ApprovedPlanMigration,
  [switch]$ExclusiveWindowConfirmed
)
$ErrorActionPreference = 'Stop'
$target = 'vhctztszenvqumicitxm'
if (!$ExclusiveWindowConfirmed) { throw 'Coordinate the exclusive q-nexus-test window before running this preflight.' }
$root = (Resolve-Path -LiteralPath $Worktree).Path
$cli = (Resolve-Path -LiteralPath $Supabase).Path
$repo = (git -C $root rev-parse --show-toplevel)
$gitDir = (git -C $root rev-parse --absolute-git-dir)
$common = (git -C $root rev-parse --path-format=absolute --git-common-dir)
if ($LASTEXITCODE -or !$repo -or !$gitDir -or !$common -or $gitDir -eq $common) {
  throw 'Use a dedicated linked Git worktree.'
}
$backup = Get-Content -LiteralPath $BackupReceipt -Raw | ConvertFrom-Json
if ($backup.projectRef -cne $target -or $backup.status -cne 'available' -or
  [string]::IsNullOrWhiteSpace($backup.reference) -or !$backup.checkedAt) {
  throw 'Verify an available q-nexus-test backup and record its project, reference, status and verification time.'
}
$plan = Get-Item -LiteralPath (Join-Path $root "supabase/migrations/$ApprovedPlanMigration")
if ($plan.Name -notmatch '^20261210000500_[a-z0-9_]+\.sql$') {
  throw 'Confirm the proposed Plan number with Malak and keep it between contract and APQP.'
}
$expected = @('20261210000400_msa_plan_contract.sql', $plan.Name, '20261211000100_apqp_integration.sql')
$refPath = Join-Path $root 'supabase/.temp/project-ref'
function Assert-Target {
  if ((Get-Content -LiteralPath $refPath -Raw).Trim() -cne $target) { throw 'Unexpected linked project.' }
  Write-Host "q-nexus-test verified ($target)"
}
Push-Location $root
try {
  Assert-Target
  $resultText = & $cli db push --linked --dry-run --output-format json
  if ($LASTEXITCODE) { throw 'Supabase dry-run failed.' }
  $result = ($resultText -join "`n") | ConvertFrom-Json
  if ($result.target.project_ref -cne $target -or @($result.seeds).Count -ne 0 -or @($result.roles).Count -ne 0) {
    throw 'Unexpected dry-run target, seeds or roles.'
  }
  $pending = @($result.migrations)
  $start = $expected.Count - $pending.Count
  if ($start -lt 0 -or ($pending.Count -and (($expected[$start..($expected.Count-1)] -join '|') -cne ($pending -join '|')))) {
    throw "Unexpected migration sequence: $($pending -join ', ')"
  }
  [pscustomobject]@{ Target=$target; BackupVerified=$true; Pending=$pending; DryRunOnly=$true }
} finally { Pop-Location }
