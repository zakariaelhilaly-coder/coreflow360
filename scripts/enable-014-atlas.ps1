[CmdletBinding()]
param([Security.SecureString]$EngineToken,[Security.SecureString]$AutomationBypass,[Security.SecureString]$ManagementToken)

$ErrorActionPreference = 'Stop'
$target = 'vhctztszenvqumicitxm'
$study = '62fab5a3-9a93-45f6-b312-25224a7f00c1'
$preview = 'https://q-nexus-recette-edijkqcu0-zakariaelhilaly-coders-projects.vercel.app'
$fixture = Join-Path $PSScriptRoot 'check-014-atlas.ps1'
& $fixture

if (!$EngineToken) { $EngineToken = Read-Host 'Vercel MSA engine token' -AsSecureString }
if (!$AutomationBypass) { $AutomationBypass = Read-Host 'Vercel Automation Bypass' -AsSecureString }
if (!$ManagementToken) { $ManagementToken = Read-Host 'Supabase Management access token' -AsSecureString }
function Unseal([Security.SecureString]$Secret) {
  if (!$Secret.Length) { throw 'Required secure input missing.' }
  [Net.NetworkCredential]::new('', $Secret).Password
}

function Status($Uri,$Headers,$Method='Get',$Body=$null) {
  try {
    if ($null -eq $Body) {
      $r = Invoke-WebRequest -Uri $Uri -UseBasicParsing -Headers $Headers -Method $Method -MaximumRedirection 0 -TimeoutSec 30
    } else {
      $r = Invoke-WebRequest -Uri $Uri -UseBasicParsing -Headers $Headers -Method $Method -Body $Body -ContentType 'application/json' -MaximumRedirection 0 -TimeoutSec 30
    }
    [int]$r.StatusCode
  } catch {
    if ($_.Exception.Response) { return [int]$_.Exception.Response.StatusCode }
    throw 'Secure HTTP request failed.'
  }
}

$engine = Unseal $EngineToken
$bypass = Unseal $AutomationBypass
$headers = @{'x-vercel-protection-bypass'=$bypass}
if ((Status "$preview/health" $headers) -ne 200 -or (Status "$preview/v1/analyze" $headers Post '{') -ne 401) {
  throw 'Preview health or unauthenticated rejection mismatch. No activation attempted.'
}
$headers.Authorization = "Bearer $engine"
if ((Status "$preview/v1/analyze" $headers Post '{') -ne 422) {
  throw 'Preview did not accept the configured credentials. No activation attempted.'
}

$management = @{Authorization=('Bearer ' + (Unseal $ManagementToken))}
$uri = "https://api.supabase.com/v1/projects/$target/secrets"
$active = @(
  @{name='MSA_VERCEL_ENGINE_TOKEN';value=$engine},
  @{name='MSA_VERCEL_BYPASS_SECRET';value=$bypass},
  @{name='MSA_VERCEL_PREVIEW_ORIGIN';value=$preview},
  @{name='MSA_VERCEL_STUDY_ID';value=$study},
  @{name='MSA_VERCEL_ENABLED';value='true'}
)
try {
  $statusCode = Status $uri $management Post (ConvertTo-Json -InputObject $active -Compress)
  if ($statusCode -notin 200,201,204) { throw "Activation failed (HTTP $statusCode)." }
  & $fixture -RunCalculation
} catch {
  $rollback = ConvertTo-Json -InputObject @(@{name='MSA_VERCEL_ENABLED';value='false'}) -Compress
  $rollbackStatus = Status $uri $management Post $rollback
  if ($rollbackStatus -notin 200,201,204) { throw "Disable immediately in q-nexus-test (HTTP $rollbackStatus)." }
  throw 'Cloud verification failed. Vercel disabled. Historical parameters were not modified.'
} finally {
  $headers.Clear()
  $management.Clear()
  Remove-Variable engine,bypass,active -ErrorAction SilentlyContinue
}
