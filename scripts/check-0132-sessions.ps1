[CmdletBinding()]
param([switch]$ExercisePlan,[switch]$ResumePlan,[switch]$SpcOnly,[switch]$MsaOnly)
$ErrorActionPreference = 'Stop'
$ref = 'vhctztszenvqumicitxm'
$base = "https://$ref.supabase.co"
$origin = 'https://q-nexus-recette.vercel.app'
$link = Join-Path $PSScriptRoot '../supabase/.temp/project-ref'
if ((Get-Content -LiteralPath $link -Raw).Trim() -cne $ref) { throw 'Unexpected worktree target.' }
$directory = Join-Path $env:LOCALAPPDATA 'QNexus0131'
$manifest = Get-Content (Join-Path $directory 'auth-0132.json') -Raw | ConvertFrom-Json
$vault = Get-Content (Join-Path $directory 'auth-0132-passwords.dpapi.json') -Raw | ConvertFrom-Json
if ($manifest.projectRef -cne $ref) { throw 'Unexpected manifest target.' }
$project = [guid]$manifest.project
$other = [guid]$manifest.otherProject
$page = Invoke-WebRequest "$origin/connexion" -UseBasicParsing -MaximumRedirection 0 -TimeoutSec 30
$asset = [regex]::Match($page.Content,'<script[^>]+src="(/assets/[^"]+\.js)"').Groups[1].Value
if (!$asset) { throw 'Vercel entry asset not found.' }
$bundle = (Invoke-WebRequest ($origin + $asset) -UseBasicParsing -MaximumRedirection 0 -TimeoutSec 30).Content
$keys = @([regex]::Matches($bundle,'sb_publishable_[A-Za-z0-9_-]{20,}') | ForEach-Object Value | Select-Object -Unique)
if (!$bundle.Contains($base) -or $keys.Count -ne 1) { throw 'The deployed public configuration could not be verified.' }
$header = @{apikey=$keys[0]}
$sessions = @{}

function Invoke-Api {
  param([string]$Route,$Body,[string]$Actor,[string]$Method='Post')
  $headers = $header.Clone()
  if ($Actor) { $headers.Authorization = "Bearer $($sessions[$Actor].access_token)" }
  try {
    $request = @{Uri=($base + $Route);UseBasicParsing=$true;Method=$Method;Headers=$headers
      MaximumRedirection=0;TimeoutSec=30;ContentType='application/json'}
    if ($Method -eq 'Post') { $request.Body = ConvertTo-Json -InputObject $Body -Depth 20 -Compress }
    $response = Invoke-WebRequest @request
    $data = if ($response.Content) { ConvertFrom-Json -InputObject $response.Content }
    [pscustomobject]@{ Status=[int]$response.StatusCode; Data=$data }
  } catch {
    $status = if ($_.Exception.Response) { [int]$_.Exception.Response.StatusCode } else { 0 }
    $errorText = $_.ErrorDetails.Message
    if (!$errorText -and $_.Exception.Response) {
      try {
        $reader = [IO.StreamReader]::new($_.Exception.Response.GetResponseStream())
        try { $errorText = $reader.ReadToEnd() } finally { $reader.Dispose() }
      } catch {}
    }
    $code = if ($errorText) {
      try {
        $errorBody = ConvertFrom-Json $errorText
        if ($errorBody.code) { $errorBody.code } else { $errorBody.error }
      } catch {}
    }
    [pscustomobject]@{ Status=$status; Code=$code }
  }
}

function Require-Response {
  param($Response,[int]$Status,[string]$Step,[string]$Code)
  if (($Status -and $Response.Status -ne $Status) -or (!$Status -and $Response.Status -lt 400) -or
      ($Code -and $Response.Code -cne $Code)) {
    throw "$Step unexpected result (HTTP $($Response.Status), code $($Response.Code))."
  }
}

function Invoke-PlanAction {
  param([string]$Actor,[guid]$Version,[int]$Etag,[string]$Action,$InputData)
  Invoke-Api '/rest/v1/rpc/plan_surveillance_action' @{
    p_projet=$project;p_version=$Version;p_etag=$Etag;p_action=$Action;p_input=$InputData
  } $Actor
}

function Invoke-SpcChecks {
  param([guid]$Version,[guid]$Station,$Rows)
  $projection = Invoke-Api '/rest/v1/rpc/plan_surveillance_poste' @{p_projet=$project;p_poste=$Station} 'operator'
  Require-Response $projection 200 'R04 operator station projection'
  $published = @($projection.Data | Where-Object id -eq $Version.ToString())
  if (!$published.Count -or @($published | Where-Object { $_.source -or $_.evidence -or $_.justification }).Count) {
    throw 'R04 published station projection has unexpected visibility.'
  }
  'R04 published station projection verified without private evidence'
  $line = $published[0].line
  $baseline = @(1..20 | ForEach-Object { ,@((12 + ($_ % 4) * 0.001), (12.003 + ($_ % 3) * 0.001), (12.005 + ($_ % 5) * 0.001)) })
  $activation = @{operation='activate';lineId=$line;chart='Xbar-R';size=3;baseline=$baseline;rules=@()
    referenceName='SPC 013.2 fixture';domain='';comparability='Recette fictive 013.2. Reference distincte, sans regroupement avec les series existantes.'}
  $edge = '/functions/v1/confirmer-spc'
  Require-Response (Invoke-Api $edge $activation 'reviewer') 422 'R05 missing domain'
  $activation.domain = 'qnexus-0132-domain-mismatch'
  Require-Response (Invoke-Api $edge $activation 'reviewer') 422 'R05 incompatible domain'
  $activation.domain = ($Rows | Where-Object revision -eq $published[0].revisionId | Select-Object -First 1).msaDomain
  if (!$activation.domain -and @($Rows.msaDomain | Select-Object -Unique).Count -eq 1) { $activation.domain = $Rows[0].msaDomain }
  if (!$activation.domain) { throw 'R05 cannot match the published line to an expected domain.' }
  $accepted = Invoke-Api $edge $activation 'reviewer'
  Require-Response $accepted 201 'R05 matching domain activation'
  if (!$accepted.Data.configurationId) { throw 'R05 activation confirmation is missing the configuration.' }
  'R05 missing and incompatible domains rejected; matching domain activated'
}

try {
  $actors = 'author','reviewer','approver','operator','outsider','suspended','revoked'
  foreach ($actor in $actors) {
    $entry = $vault.$actor
    if (!$entry.id -or $entry.email -ine $manifest.accounts.$actor) { throw "Unexpected private fixture entry for $actor." }
    $secure = ConvertTo-SecureString $entry.password
    try {
      $login = Invoke-Api '/auth/v1/token?grant_type=password' @{
        email=$entry.email; password=[System.Net.NetworkCredential]::new('', $secure).Password
      }
      if ($login.Status -ne 200 -or !$login.Data.access_token -or $login.Data.user.id -cne $entry.id) {
        throw "Auth sign-in failed for $actor (HTTP $($login.Status))."
      }
      $sessions[$actor] = $login.Data
    } finally { $secure.Dispose() }
  }
  if (@($sessions.Values | ForEach-Object {$_.user.id} | Select-Object -Unique).Count -ne 7) {
    throw 'Expected seven distinct authenticated users.'
  }
  'Auth sign-in: 7/7 distinct sessions'
  if ($SpcOnly -or $MsaOnly) {
    $saved = Get-Content (Join-Path $directory 'auth-0132-plan-run.json') -Raw | ConvertFrom-Json
    $version = [guid]$saved.safe_launch.version
    $plan = Invoke-Api '/rest/v1/rpc/plan_surveillance_lire' @{p_projet=$project} 'author'
    Require-Response $plan 200 'Read exact published test Plan'
    $publishedPlan = $plan.Data.plans | ForEach-Object versions | Where-Object id -eq $version.ToString()
    if ($publishedPlan.status -cne 'publie' -or @($plan.Data.stations).Count -ne 1) { throw 'Test Plan or Atlas station is not uniquely available.' }
    if ($MsaOnly) {
      foreach ($row in $publishedPlan.rows) {
        $body = @{p_projet=$project;p_instrument=$row.instrument;p_revision=$row.revision
          p_methode=$row.method;p_domaine=$row.msaDomain}
        $now = Invoke-Api '/rest/v1/rpc/plan_surveillance_qualifier' $body 'reviewer'
        Require-Response $now 200 'R03 current qualification'
        if ($now.Data.state -ne 'qualified') { throw 'R03 fixture no longer qualified.' }
        $due = @($now.Data.calibrationDue,$now.Data.msaDue | Where-Object { $_ } | Sort-Object { [DateTimeOffset]$_ } | Select-Object -First 1)
        if (!$due.Count) { throw 'R03 exact expiration has no dated proof.' }
        $body.p_date = $due[0]
        $boundary = Invoke-Api '/rest/v1/rpc/plan_surveillance_qualifier' $body 'reviewer'
        Require-Response $boundary 200 'R03 expiration boundary'
        if ($boundary.Data.state -ne 'expired') { throw "R03 expected expiration at boundary, got $($boundary.Data.state)." }
        "R03 qualified before deadline and expired at the exact evidence deadline; study present: $([bool]$now.Data.msaId)"
      }
    } else { Invoke-SpcChecks $version $plan.Data.stations[0].id $publishedPlan.rows }
    return
  }
  $rights = @{}
  foreach ($actor in $actors) {
    $access = Invoke-Api '/rest/v1/rpc/contexte_nexqual' @{} $actor
    if ($access.Status -ne 200) { throw "Context unavailable for $actor (HTTP $($access.Status))." }
    $rights[$actor] = @($access.Data | Where-Object projet_id -eq $project.ToString() | ForEach-Object droits)
  }
  if ('plan:U' -notin $rights.author -or 'plan:V' -notin $rights.reviewer -or 'plan:V' -notin $rights.approver -or
      'plan:R' -notin $rights.operator -or 'msa:R' -in $rights.operator -or 'plan:R' -in $rights.outsider) {
    throw 'Effective rights do not match the test scenarios.'
  }
  'R04 role scopes: expected author/reviewer/approver rights; operator without MSA read; outsider excluded'
  $readRoute = '/rest/v1/rpc/plan_surveillance_lire'
  $query = @{p_projet=$project}
  $anonymous = Invoke-Api $readRoute $query
  $outsider = Invoke-Api $readRoute $query 'outsider'
  $outsideOwn = Invoke-Api $readRoute @{p_projet=$other} 'outsider'
  if ($anonymous.Status -notin 401,403 -or $outsider.Status -ne 403 -or $outsideOwn.Status -ne 200) {
    throw "Unexpected boundary statuses: anonymous=$($anonymous.Status), outside=$($outsider.Status), own=$($outsideOwn.Status)."
  }
  'R04 scope boundaries: anonymous and cross-project denied; own project permitted'
  $plan = Invoke-Api $readRoute $query 'author'
  $operator = Invoke-Api $readRoute $query 'operator'
  if ($plan.Status -ne 200 -or $operator.Status -ne 200 -or @($operator.Data.pfmeas).Count -or @($operator.Data.instruments).Count) {
    throw 'Unexpected author or operator Plan response.'
  }
  $before = Invoke-Api $readRoute $query 'revoked'
  $logout = Invoke-Api '/auth/v1/logout?scope=local' @{} 'revoked'
  $after = Invoke-Api $readRoute $query 'revoked'
  "R04 revocation: before HTTP $($before.Status), logout HTTP $($logout.Status), same JWT after HTTP $($after.Status)"
  $sessions.Remove('revoked')
  $counts = [ordered]@{}
  foreach ($property in 'pfmeas','operations','revisions','stations','instruments','plans') {
    $counts[$property] = @($plan.Data.$property).Count
  }
  [pscustomobject]$counts
  if (!$ExercisePlan) { return }

  if ($counts.pfmeas -ne 1 -or $counts.stations -ne 1) { throw 'Atlas PFMEA or station selection is ambiguous.' }
  $pfmea = $plan.Data.pfmeas[0].id
  $station = $plan.Data.stations[0].id
  $sources = Invoke-Api $readRoute @{p_projet=$project;p_pfmea=$pfmea} 'author'
  Require-Response $sources 200 'R01 source read'
  $sourceRows = @($sources.Data.sources | Where-Object { $_ })
  if (!$sourceRows.Count -or @($sourceRows | Where-Object { $_.issue -or !$_.revision -or !$_.operation }).Count) {
    throw 'R01 lacks an applicable PFMEA source with a revision and 4M operation.'
  }
  $fixture = Join-Path $directory 'auth-0132-plan-run.json'
  if ((Test-Path $fixture) -and !$ResumePlan) { throw 'A previous Plan run exists. Inspect the private run file before resuming.' }
  $saved = if ($ResumePlan) { Get-Content -LiteralPath $fixture -Raw | ConvertFrom-Json }
  $run = [ordered]@{}
  foreach ($kind in 'prototype','pre_lancement','production','safe_launch') {
    $run[$kind] = if ($ResumePlan) { $saved.$kind } else { @{document=[guid]::NewGuid().ToString();version=$null} }
  }
  $run | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $fixture -Encoding UTF8
  foreach ($kind in $run.Keys) {
    if ($ResumePlan -and $run[$kind].version) { continue }
    $created = Invoke-Api '/rest/v1/rpc/plan_surveillance_creer' @{
      p_projet=$project;p_document=$run[$kind].document;p_label="Recette Cloud 013.2 $kind";p_type=$kind;p_criteria=''
    } 'author'
    Require-Response $created 200 "R02 create $kind"
    $run[$kind].version = [guid]$created.Data
    $run | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $fixture -Encoding UTF8
  }
  $version = [guid]$run.safe_launch.version
  if (!$ResumePlan) {
    $generated = Invoke-PlanAction author $version 0 generer @{pfmea=$pfmea}
    Require-Response $generated 200 'R01 PFMEA generation'
    if ($generated.Data.emptySource -or @($generated.Data.issues | Where-Object { $_ }).Count) { throw 'R01 generation returned issues.' }
  }
  $loaded = Invoke-Api $readRoute $query 'author'
  Require-Response $loaded 200 'R01 generated Plan read'
  $createdVersions = @($run.Values | ForEach-Object { $_.version.ToString() })
  $createdKinds = @($loaded.Data.plans | Where-Object { $_.versions[0].id -in $createdVersions } | ForEach-Object type)
  if (@($createdKinds | Select-Object -Unique).Count -ne 4) { throw 'R02 did not return four test Plan types.' }
  $draft = $loaded.Data.plans | ForEach-Object versions | Where-Object id -eq $version.ToString()
  if (!$draft -or $draft.status -cne 'brouillon' -or @($draft.rows).Count -ne $sourceRows.Count) { throw 'Expected unchanged generated draft.' }
  foreach ($row in $draft.rows) {
    if (@($sourceRows | Where-Object { $_.source -ceq $row.source -and $_.operation -ceq $row.operation -and $_.revision -ceq $row.revision }).Count -ne 1) {
      throw 'R01 provenance, operation or revision mismatch.'
    }
  }
  if (!$ResumePlan) {
    Require-Response (Invoke-PlanAction author $version 0 generer @{pfmea=$pfmea}) 0 'R01 stale write' '40001'
    Require-Response (Invoke-PlanAction author $version $draft.etag generer @{pfmea=$pfmea}) 200 'R01 idempotent replay'
  }
  "R01 generation and exact provenance: $($sourceRows.Count) rows; stale write rejected; replay accepted"
  'R02 four Plan types created and read'

  $studies = Invoke-Api "/rest/v1/etude_msa?select=id,instrument_id,revision_caracteristique_id,methode_mesure,domaine_validite&projet_id=eq.$project" $null 'reviewer' Get
  Require-Response $studies 200 'R03 study selection'
  $qualified = @{}
  foreach ($rev in @($draft.rows.revision | Select-Object -Unique)) {
    foreach ($study in @($studies.Data | Where-Object { $_.revision_caracteristique_id -eq $rev -and $_.methode_mesure -and $_.domaine_validite })) {
      $body = @{p_projet=$project;p_instrument=$study.instrument_id;p_revision=$rev
        p_methode=$study.methode_mesure;p_domaine=$study.domaine_validite}
      $qual = Invoke-Api '/rest/v1/rpc/plan_surveillance_qualifier' $body 'reviewer'
      Require-Response $qual 200 'R03 live qualification'
      if ($qual.Data.state -eq 'qualified') {
        $qualified[$rev] = $study
        $body.p_domaine = 'qnexus-0132-domain-mismatch'
        $wrong = Invoke-Api '/rest/v1/rpc/plan_surveillance_qualifier' $body 'reviewer'
        Require-Response $wrong 200 'R03 unmatched domain'
        if ($qual.Data.msaId -and ($wrong.Data.state -eq 'qualified' -or $wrong.Data.msaId)) {
          throw 'R03 qualification accepted an incompatible MSA domain.'
        }
        if (!$qual.Data.msaId) {
          'R03 available fixture has no applicable MSA study in the returned proof; exact-study discrimination is unverified'
        } else {
          'R03 exact MSA study present; unmatched domain rejected'
        }
        Require-Response (Invoke-Api '/rest/v1/rpc/plan_surveillance_qualifier' $body 'operator') 403 'R04 operator private proof denial' '42501'
        break
      }
    }
  }
  "R03 current qualification: $($qualified.Count) qualified revisions"
  if (!$qualified.Count) { throw 'No qualified MSA fixture is currently available for R02 publication or R05 activation.' }
  $rows = @(foreach ($row in $draft.rows) {
    $study = $qualified[$row.revision]
    if (!$study) { throw 'A generated row lacks a qualified MSA fixture.' }
    @{source=$row.source;operation=$row.operation;revision=$row.revision;station=$station
      instrument=$study.instrument_id;sampling=3;reminder=60;frequency='Horaire'
      method=$study.methode_mesure;msaDomain=$study.domaine_validite;reaction='Isoler le lot fictif'}
  })
  Require-Response (Invoke-PlanAction author $version $draft.etag soumettre @{rows=$rows;criteria=''}) 400 'R02 Safe Launch criterion required' '23514'
  Require-Response (Invoke-PlanAction author $version $draft.etag soumettre @{rows=$rows;criteria='Capabilité de recette'}) 200 'R02 submission'
  $etag = $draft.etag + 1
  Require-Response (Invoke-PlanAction reviewer $version $etag verifier @{attested=$true}) 200 'R02 distinct verification'
  Require-Response (Invoke-PlanAction reviewer $version $etag approuver @{attested=$true}) 400 'R02 same reviewer denied' '23514'
  Require-Response (Invoke-PlanAction approver $version $etag approuver @{attested=$true}) 200 'R02 distinct approval'
  $effective = [DateTimeOffset]::UtcNow.AddSeconds(-15).ToString('o')
  Require-Response (Invoke-PlanAction approver $version $etag publier @{effective=$effective}) 200 'R02 publication'
  Require-Response (Invoke-PlanAction author $version $etag enregistrer @{rows=$rows;criteria='Modification interdite'}) 400 'R02 immutable publication' '23514'
  'R02 Safe Launch gate, independent verification and approval, publication and immutability'
  Invoke-SpcChecks $version $station $rows
} finally {
  foreach ($actor in @($sessions.Keys)) { $null = Invoke-Api '/auth/v1/logout?scope=local' @{} $actor }
  $sessions.Clear()
}
