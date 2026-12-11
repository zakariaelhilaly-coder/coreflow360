[CmdletBinding()]
param([switch]$ExercisePlan,[switch]$ResumePlan,[switch]$SpcOnly,[switch]$MsaOnly,
  [switch]$ModuleSmoke,[switch]$ProvisionStation,[switch]$StationTransition,[switch]$PlanNegatives,[switch]$Ax01Read,
  [guid]$MsaStudy = [guid]::Empty)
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
      MaximumRedirection=0;TimeoutSec=30;ContentType='application/json; charset=utf-8'}
    if ($Method -eq 'Post') {
      $request.Body = [Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject $Body -Depth 20 -Compress))
    }
    $response = Invoke-WebRequest @request
    $data = if ($response.Content) { ConvertFrom-Json -InputObject $response.Content }
    [pscustomobject]@{ Status=[int]$response.StatusCode; Data=$data; ServerDate=$response.Headers['Date'] }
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
  if ($ProvisionStation) {
    $email = Read-Host 'Atlas Q-NEXUS administrator email'
    $secure = Read-Host 'Atlas Q-NEXUS administrator password' -AsSecureString
    try {
      $login = Invoke-Api '/auth/v1/token?grant_type=password' @{
        email=$email;password=[System.Net.NetworkCredential]::new('', $secure).Password
      }
    } finally { $secure.Dispose() }
    Require-Response $login 200 'Atlas administrator login'
    $sessions.admin = $login.Data
    $site = [guid]$manifest.site
    $rights = Invoke-Api '/rest/v1/rpc/contexte_nexqual' @{} 'admin'
    Require-Response $rights 200 'Atlas administrator context'
    if (!@($rights.Data | Where-Object { $_.site_id -eq $site.ToString() -and !$_.projet_id -and 'comptes:G' -in $_.droits }).Count) {
      throw 'Atlas site-level comptes:G is required.'
    }
    $path = '/rest/v1/rpc/apqp_catalogue'
    $catalogue = Invoke-Api $path @{p_site=$site;p_projet=$project} 'admin'
    Require-Response $catalogue 200 'Atlas catalogue'
    $stationCode = 'TOUR-0132-R06'
    $match = @($catalogue.Data.directory.stations | Where-Object label -eq $stationCode)
    if ($match.Count -gt 1) { throw 'Ambiguous Atlas test station.' }
    if (!$match.Count) {
      $new = Invoke-Api '/rest/v1/rpc/apqp_referentiel' @{
        p_site=$site;p_projet=$project;p_type='poste';p_id=$null;p_data=@{label=$stationCode;code=$stationCode}
      } 'admin'
      Require-Response $new 200 'Create second Atlas test station'
      $catalogue = Invoke-Api $path @{p_site=$site;p_projet=$project} 'admin'
      Require-Response $catalogue 200 'Verify second Atlas test station'
      $match = @($catalogue.Data.directory.stations | Where-Object label -eq $stationCode)
      if ($match.Count -ne 1 -or $match[0].id -ne $new.Data) { throw 'New station could not be confirmed.' }
    }
    [pscustomobject]@{Target=$ref;Station=$stationCode;StationVerified=$true}
    return
  }
  $actors = 'author','reviewer','approver','operator','outsider','suspended','revoked'
  if ($ModuleSmoke -or $Ax01Read -or $MsaStudy -ne [guid]::Empty) { $actors = @('reviewer') }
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
  if (@($sessions.Values | ForEach-Object {$_.user.id} | Select-Object -Unique).Count -ne $actors.Count) {
    throw 'Expected distinct authenticated users.'
  }
  if ($ModuleSmoke) {
    $context = Invoke-Api '/rest/v1/rpc/contexte_nexqual' @{} 'reviewer'
    Require-Response $context 200 'Six-module Auth scope'
    $scope = @($context.Data | Where-Object projet_id -eq $project.ToString())
    if ($scope.Count -ne 1) { throw 'Expected one Atlas project context.' }
    $site = [guid]$manifest.site
    $checks = [ordered]@{
      APQP=@('/rest/v1/rpc/apqp_catalogue',@{p_site=$site;p_projet=$project},'Post')
      AMDEC=@("/rest/v1/etude_amdec?select=id&projet_id=eq.$project",$null,'Get')
      Plan=@('/rest/v1/rpc/plan_surveillance_lire',@{p_projet=$project},'Post')
      MSA=@("/rest/v1/etude_msa?select=id&projet_id=eq.$project",$null,'Get')
      SPC=@("/rest/v1/configuration_spc?select=id&projet_id=eq.$project",$null,'Get')
      PPAP=@('/rest/v1/rpc/ppap_projets',@{p_entreprise=$scope[0].entreprise_id;p_site=$site;p_projet=$project},'Post')
    }
    foreach ($module in $checks.Keys) {
      $check = $checks[$module]
      $response = Invoke-Api $check[0] $check[1] 'reviewer' $check[2]
      [pscustomobject]@{Module=$module;Status=$response.Status;Code=$response.Code}
    }
    return
  }
  if ($MsaStudy -ne [guid]::Empty) {
    $study = Invoke-Api "/rest/v1/etude_msa?select=id&id=eq.$MsaStudy&projet_id=eq.$project" $null 'reviewer' Get
    Require-Response $study 200 'Read authorized Atlas study'
    if (@($study.Data | Where-Object id -eq $MsaStudy.ToString()).Count -ne 1) { throw 'The study is outside the verified Atlas test project.' }
    $analysis = Invoke-Api '/functions/v1/analyser-msa' @{id=$MsaStudy} 'reviewer'
    Require-Response $analysis 200 'Auth to Edge to Python calculation'
    if (!$analysis.Data.engine -or !$analysis.Data.result) { throw 'Unexpected MSA engine result.' }
    [pscustomobject]@{Target=$ref;CalculationVerified=$true;Engine=$analysis.Data.engine}
    return
  }
  "Auth sign-in: $($actors.Count)/$($actors.Count) distinct sessions"
  if ($Ax01Read) {
    $saved = Get-Content (Join-Path $directory 'auth-0132-plan-run.json') -Raw | ConvertFrom-Json
    $v1 = [guid]$saved.safe_launch.version
    $plan = Invoke-Api '/rest/v1/rpc/plan_surveillance_lire' @{p_projet=$project} 'reviewer'
    Require-Response $plan 200 'AX-01 Atlas Plan inventory'
    $document = @($plan.Data.plans | Where-Object { $v1.ToString() -in $_.versions.id })
    if ($document.Count -ne 1) { throw 'Expected one Cloud Atlas test Plan.' }
    $versions = @(foreach ($version in $document[0].versions) {
      @{id=$version.id;parent=$version.parent;number=$version.number;status=$version.status;effective=$version.effective
        pfmea=$version.pfmea; rows=@($version.rows | Select-Object source,operation,revision,station,instrument,msaDomain)}
    })
    $studies = Invoke-Api "/rest/v1/etude_msa?select=id,revision_caracteristique_id,instrument_id,decision&projet_id=eq.$project" $null 'reviewer' Get
    Require-Response $studies 200 'AX-01 studies inventory'
    $configs = Invoke-Api "/rest/v1/configuration_spc?select=id,version_plan_id,revision_caracteristique_id,statut&projet_id=eq.$project" $null 'reviewer' Get
    Require-Response $configs 200 'AX-01 configuration inventory'
    @{target=$ref;project=$project;site=$manifest.site;product=$plan.Data.product;versions=$versions
      stations=$plan.Data.stations; studies=$studies.Data;configs=$configs.Data} |
      ConvertTo-Json -Depth 10 | Set-Content -LiteralPath (Join-Path $directory 'ax01-atlas-references.json') -Encoding UTF8
    [pscustomobject]@{AtlasReferencesSaved=$true;PlanVersions=$versions.Count;Stations=@($plan.Data.stations).Count
      Studies=@($studies.Data).Count;Configurations=@($configs.Data).Count}
    return
  }
  if ($PlanNegatives) {
    $saved = Get-Content (Join-Path $directory 'auth-0132-plan-run.json') -Raw | ConvertFrom-Json
    $draft = [guid]$saved.pre_lancement.version
    $v1 = [guid]$saved.safe_launch.version
    $query = @{p_projet=$project}
    $route = '/rest/v1/rpc/plan_surveillance_lire'
    $before = Invoke-Api $route $query 'author'
    Require-Response $before 200 'Read fixture draft and published V1'
    $baseline = $before.Data.plans | ForEach-Object versions | Where-Object id -eq $draft.ToString()
    $proof = $before.Data.plans | ForEach-Object versions | Where-Object id -eq $v1.ToString()
    if ($baseline.status -cne 'brouillon' -or $baseline.etag -ne 0 -or $proof.status -cne 'publie' -or !$proof.pfmea) {
      throw 'Expected an unused test draft and the published V1.'
    }
    $bad = Invoke-PlanAction author $draft 0 generer @{pfmea=[guid]::NewGuid()}
    Require-Response $bad 200 'R01 unknown PFMEA'
    if (!$bad.Data.emptySource) { throw 'R01 unknown source was not rejected.' }
    $after = Invoke-Api $route $query 'author'
    Require-Response $after 200 'Verify unchanged R01 draft'
    $stable = $after.Data.plans | ForEach-Object versions | Where-Object id -eq $draft.ToString()
    if ($stable.etag -ne 0 -or $stable.pfmea -or @($stable.rows).Count) { throw 'R01 invalid source changed the draft.' }
    'R01 unknown PFMEA rejected without modifying the test draft'
    Require-Response (Invoke-PlanAction author $draft 0 generer @{pfmea=$proof.pfmea}) 200 'Generate refusal fixture'
    $rows = @(foreach ($row in $proof.rows) {
      @{source=$row.source;operation=$row.operation;revision=$row.revision;station=$row.station
        instrument=$row.instrument;sampling=$row.sampling;reminder=$row.reminder;frequency=$row.frequency
        method=$row.method;msaDomain=$row.msaDomain;reaction=$row.reaction}
    })
    Require-Response (Invoke-PlanAction author $draft 1 soumettre @{rows=$rows;criteria=$proof.criteria}) 200 'Submit refusal fixture'
    Require-Response (Invoke-PlanAction reviewer $draft 2 refuser @{attested=$true;step='verification'}) 400 'R02 require refusal reason' '23514'
    Require-Response (Invoke-PlanAction reviewer $draft 2 refuser @{
      attested=$true;step='verification';reason='Motif fictif de recette 013.2'
    }) 200 'R02 record reason'
    $after = Invoke-Api $route $query 'reviewer'
    Require-Response $after 200 'Read R02 refusal evidence'
    $rejected = $after.Data.plans | ForEach-Object versions | Where-Object id -eq $draft.ToString()
    if (@($rejected.decisions | Where-Object { !$_.accepted -and $_.reason -eq 'Motif fictif de recette 013.2' }).Count -ne 1) {
      throw 'R02 missing recorded refusal.'
    }
    'R02 motivated refusal verified on the separate draft'
    return
  }
  if ($StationTransition) {
    $saved = Get-Content (Join-Path $directory 'auth-0132-plan-run.json') -Raw | ConvertFrom-Json
    $v1 = [guid]$saved.safe_launch.version
    $plan = Invoke-Api '/rest/v1/rpc/plan_surveillance_lire' @{p_projet=$project} 'author'
    Require-Response $plan 200 'R06 read Atlas test Plan'
    $document = @($plan.Data.plans | Where-Object { $v1.ToString() -in $_.versions.id })
    $station = @($plan.Data.stations | Where-Object label -eq 'TOUR-0132-R06')
    if ($document.Count -ne 1 -or @($document[0].versions).Count -gt 2 -or $station.Count -ne 1) {
      throw 'R06 requires the distinct second Atlas station and the exact test Plan.'
    }
    $initial = $document[0].versions | Where-Object id -eq $v1.ToString()
    if ($initial.status -cne 'publie' -or !@($initial.rows).Count -or @($initial.rows.station | Select-Object -Unique).Count -ne 1) {
      throw 'R06 expected the published test V1 at one station.'
    }
    $first = [guid]$initial.rows[0].station
    $second = [guid]$station[0].id
    if ($first -eq $second) { throw 'R06 stations are identical.' }
    $route = '/rest/v1/rpc/plan_surveillance_poste'
    $atFirst = @{p_projet=$project;p_poste=$first}
    $atSecond = @{p_projet=$project;p_poste=$second}
    $before = Invoke-Api $route $atFirst 'operator'
    Require-Response $before 200 'R06 initial station'
    if ($v1.ToString() -notin $before.Data.id) { throw 'R06 old station does not expose V1.' }
    $existing = $document[0].versions | Where-Object id -ne $v1.ToString()
    if ($existing) {
      if ($existing.status -cne 'brouillon' -or $existing.parent -ne $v1.ToString() -or $existing.etag -ne 0) {
        throw 'R06 existing revision is not the untouched draft.'
      }
      $v2 = [guid]$existing.id
    } else {
      $revision = Invoke-PlanAction author $v1 $initial.etag reviser @{}
      Require-Response $revision 200 'R06 create V2 revision'
      $v2 = [guid]$revision.Data.id
    }
    if ($v2 -eq [guid]::Empty -or $v2 -eq $v1) { throw 'R06 invalid V2.' }
    $rows = @(foreach ($row in $initial.rows) {
      @{source=$row.source;operation=$row.operation;revision=$row.revision;station=$second
        instrument=$row.instrument;sampling=$row.sampling;reminder=$row.reminder;frequency=$row.frequency
        method=$row.method;msaDomain=$row.msaDomain;reaction=$row.reaction}
    })
    Require-Response (Invoke-PlanAction author $v2 0 soumettre @{rows=$rows;criteria=$initial.criteria}) 200 'R06 submit V2'
    Require-Response (Invoke-PlanAction reviewer $v2 1 verifier @{attested=$true}) 200 'R06 verify V2'
    $approved = Invoke-PlanAction approver $v2 1 approuver @{attested=$true}
    Require-Response $approved 200 'R06 approve V2'
    $effective = [DateTimeOffset]::Parse($approved.ServerDate).AddSeconds(30)
    Require-Response (Invoke-PlanAction approver $v2 1 publier @{effective=$effective.ToString('o')}) 200 'R06 schedule V2'
    $oldRead = Invoke-Api $route $atFirst 'operator'
    $newRead = Invoke-Api $route $atSecond 'operator'
    Require-Response $oldRead 200 'R06 pre-effective old station'
    Require-Response $newRead 200 'R06 pre-effective new station'
    if ([DateTimeOffset]::Parse($newRead.ServerDate) -ge $effective -or $v1.ToString() -notin $oldRead.Data.id -or
        $v2.ToString() -in $newRead.Data.id) { throw 'R06 pre-effective projection mismatch.' }
    $delay = [Math]::Max(0, [Math]::Ceiling(($effective - [DateTimeOffset]::Parse($newRead.ServerDate)).TotalSeconds) + 1)
    Start-Sleep -Seconds $delay
    $oldRead = Invoke-Api $route $atFirst 'operator'
    $newRead = Invoke-Api $route $atSecond 'operator'
    Require-Response $oldRead 200 'R06 post-effective old station'
    Require-Response $newRead 200 'R06 post-effective new station'
    $current = @($newRead.Data | Where-Object id -eq $v2.ToString())
    if ([DateTimeOffset]::Parse($newRead.ServerDate) -lt $effective -or $v1.ToString() -in $oldRead.Data.id -or
        $current.Count -ne $rows.Count -or @($current.line | Select-Object -Unique).Count -ne $rows.Count -or
        @($current | Where-Object { $_.source -or $_.evidence -or $_.justification }).Count) {
      throw 'R06 post-effective projection mismatch.'
    }
    [pscustomobject]@{Scenario='R06';EffectiveUtc=$effective.ToString('o');BeforeVerified=$true
      AfterVerified=$true;PreviousStationWithdrawn=$true;Rows=$current.Count}
    return
  }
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
