[CmdletBinding()]
param([switch]$RunCalculation)
$ErrorActionPreference = 'Stop'
$ref = 'vhctztszenvqumicitxm'
$base = "https://$ref.supabase.co"
$origin = 'https://q-nexus-recette.vercel.app'
$directory = Join-Path $env:LOCALAPPDATA 'QNexus0131'
$manifest = Get-Content (Join-Path $directory 'auth-0132.json') -Raw | ConvertFrom-Json
$vault = Get-Content (Join-Path $directory 'auth-0132-passwords.dpapi.json') -Raw | ConvertFrom-Json
if ($manifest.projectRef -cne $ref) { throw 'Unexpected manifest target.' }
$project = [guid]$manifest.project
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

function Normalize-Json($value) {
  if ($value -is [pscustomobject]) {
    return '{' + (($value.PSObject.Properties.Name | Sort-Object -CaseSensitive | ForEach-Object {
      (ConvertTo-Json $_ -Compress) + ':' + (Normalize-Json $value.$_)
    }) -join ',') + '}'
  }
  if ($value -is [array]) { return '[' + (($value | ForEach-Object { Normalize-Json $_ }) -join ',') + ']' }
  if ($null -eq $value) { return 'null' }
  ConvertTo-Json -InputObject $value -Compress
}
$study = '62fab5a3-9a93-45f6-b312-25224a7f00c1'
$actors = 'reviewer','operator'
try {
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

  $route = "/rest/v1/etude_msa?select=id,revision_msa,analyse_msa&id=eq.$study&projet_id=eq.$project"
  $before = Invoke-Api $route $null 'reviewer' Get
  Require-Response $before 200 'Atlas study'
  if (@($before.Data).Count -ne 1 -or $before.Data[0].id -ne $study) { throw 'Unexpected Atlas study.' }
  $input = Invoke-Api '/rest/v1/rpc/msa_entree_analyse' @{p_etude=$study} 'reviewer'
  Require-Response $input 200 'Quality session and study design'
  if ($input.Data.request.method -cne 'biais' -or $input.Data.revision -ne 3) { throw 'Unexpected synthetic study design or revision.' }
  $edge = '/functions/v1/analyser-msa'
  Require-Response (Invoke-Api $edge @{id=$study}) 401 'Missing JWT'
  Require-Response (Invoke-Api $edge @{id=$study} 'operator') 403 'Operator denied'
  if (-not $RunCalculation) {
    [pscustomobject]@{Target=$ref;QualitySession=$true;SyntheticRevision=3;DeniedWithoutJwt=$true;DeniedOperator=$true;Mode='Preflight'}
    return
  }
  $analysis = Invoke-Api $edge @{id=$study} 'reviewer'
  Require-Response $analysis 200 'MSA official calculation'
  $after = Invoke-Api $route $null 'reviewer' Get
  Require-Response $after 200 'MSA persistence readback'
  $saved = @($after.Data)[0]
  if (!$analysis.Data.engine -or !$analysis.Data.result -or $saved.revision_msa -ne $input.Data.revision -or
      (Normalize-Json $saved.analyse_msa) -cne (Normalize-Json $analysis.Data)) {
    throw 'MSA persistence or revision mismatch.'
  }
  [pscustomobject]@{Target=$ref;Calculation=$true;Persistence=$true;DeniedWithoutJwt=$true;DeniedOperator=$true}
} finally {
  $sessions.Clear()
}