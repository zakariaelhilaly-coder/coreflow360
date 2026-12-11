[CmdletBinding()]
param(
  [Security.SecureString]$EngineToken,
  [Security.SecureString]$AutomationBypass,
  [switch]$PrepareOnly,
  [string]$SupabaseCli = (Join-Path ([Environment]::GetFolderPath('UserProfile')) 'OneDrive/Bureau/Q-NEXUS-recette-0131/node_modules/@supabase/cli-windows-x64/bin/supabase.exe')
)

$ErrorActionPreference = 'Stop'
$target = 'vhctztszenvqumicitxm'
$study = '62fab5a3-9a93-45f6-b312-25224a7f00c1'
$preview = 'https://q-nexus-recette-edijkqcu0-zakariaelhilaly-coders-projects.vercel.app'
$fixture = Join-Path $PSScriptRoot 'check-014-atlas.ps1'
$cli = Get-Item -LiteralPath $SupabaseCli -ErrorAction Stop
if ($cli.Name -ine 'supabase.exe' -or $cli.PSIsContainer) { throw 'Expected Supabase native CLI.' }
& $fixture

function Unseal([Security.SecureString]$Secret) {
  if (!$Secret.Length) { throw 'Required secure input missing.' }
  [Net.NetworkCredential]::new('', $Secret).Password
}

function Status($Uri,$Headers,$Method='Get') {
  try {
    $argsHttps = @{Uri=$Uri;UseBasicParsing=$true;Headers=$Headers;Method=$Method;MaximumRedirection=0;TimeoutSec=30}
    if ($Method -eq 'Post') { $argsHttps.Body = '{}'; $argsHttps.ContentType = 'application/json' }
    [int](Invoke-WebRequest @argsHttps).StatusCode
  } catch {
    if ($_.Exception.Response) { return [int]$_.Exception.Response.StatusCode }
    throw 'Secure Preview request failed.'
  }
}

function Set-PreviewSecrets([System.Collections.IDictionary]$Values) {
  $name = 'qnexus-msa014-' + [guid]::NewGuid().ToString('N')
  $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User
  $acl = [IO.Pipes.PipeSecurity]::new()
  $acl.SetAccessRuleProtection($true,$false)
  $acl.AddAccessRule([IO.Pipes.PipeAccessRule]::new($sid,[IO.Pipes.PipeAccessRights]::FullControl,
    [Security.AccessControl.AccessControlType]::Allow))
  $pipe = [IO.Pipes.NamedPipeServerStream]::new($name,[IO.Pipes.PipeDirection]::Out,1,
    [IO.Pipes.PipeTransmissionMode]::Byte,[IO.Pipes.PipeOptions]::Asynchronous,0,0,$acl)
  $process = [Diagnostics.Process]::new()
  $started = $false
  try {
    $process.StartInfo.FileName = $cli.FullName
    $process.StartInfo.Arguments = "secrets set --remote=$target --yes --env-file \\.\pipe\$name"
    $process.StartInfo.UseShellExecute = $false
    $process.StartInfo.CreateNoWindow = $true
    $process.StartInfo.RedirectStandardOutput = $true
    $process.StartInfo.RedirectStandardError = $true
    $started = $process.Start()
    $outputTask = $process.StandardOutput.ReadToEndAsync()
    $errorTask = $process.StandardError.ReadToEndAsync()
    if (!$pipe.WaitForConnectionAsync().Wait(12000)) { throw 'Supabase CLI could not open the private memory pipe.' }
    $lines = foreach ($key in $Values.Keys) {
      $value = [string]$Values[$key]
      if ($key -cnotmatch '^MSA_VERCEL_[A-Z_]+$' -or $value -notmatch '^[A-Za-z0-9_.:/+=-]+$') {
        throw 'Unsupported secret format.'
      }
      "$key=$value"
    }
    $bytes = [Text.Encoding]::UTF8.GetBytes(($lines -join "`n") + "`n")
    try { $pipe.Write($bytes,0,$bytes.Length) }
    finally { [Array]::Clear($bytes,0,$bytes.Length); $pipe.Dispose() }
    if (!$process.WaitForExit(30000)) { throw 'Supabase CLI did not confirm the result.' }
    if ($process.ExitCode -ne 0) { throw "Supabase CLI failed with exit code $($process.ExitCode)." }
  } finally {
    $pipe.Dispose()
    if ($started -and !$process.HasExited) { $process.Kill() }
    $process.Dispose()
  }
}

if (!$AutomationBypass) {
  $encrypted = Join-Path $env:LOCALAPPDATA 'QNexus0131/msa014-vercel-bypass.dpapi'
  if (Test-Path -LiteralPath $encrypted) {
    $AutomationBypass = ConvertTo-SecureString (Get-Content -LiteralPath $encrypted -Raw).Trim()
  } else {
    $AutomationBypass = Read-Host 'Vercel Automation Bypass' -AsSecureString
  }
}
$settings = [ordered]@{
  MSA_VERCEL_PREVIEW_ORIGIN = $preview
  MSA_VERCEL_STUDY_ID = $study
  MSA_VERCEL_BYPASS_SECRET = Unseal $AutomationBypass
  MSA_VERCEL_ENABLED = 'false'
}
$headers = @{'x-vercel-protection-bypass'=$settings.MSA_VERCEL_BYPASS_SECRET}
try {
  if ((Status "$preview/health" $headers) -ne 200 -or (Status "$preview/v1/analyze" $headers Post) -ne 401) {
    throw 'Preview health or unauthenticated rejection mismatch. No activation attempted.'
  }
  if ($PrepareOnly) {
    Set-PreviewSecrets $settings
    [pscustomobject]@{Target=$target;Enabled=$false;PreviewVerified=$true;StudyVerified=$true}
    return
  }
  if (!$EngineToken) { $EngineToken = Read-Host 'Vercel MSA engine token' -AsSecureString }
  $settings.MSA_VERCEL_ENGINE_TOKEN = Unseal $EngineToken
  $headers.Authorization = "Bearer $($settings.MSA_VERCEL_ENGINE_TOKEN)"
  if ((Status "$preview/v1/analyze" $headers Post) -ne 422) {
    throw 'Preview did not accept the configured token. No activation attempted.'
  }
  $settings.MSA_VERCEL_ENABLED = 'true'
  try {
    Set-PreviewSecrets $settings
    & $fixture -RunCalculation
  } catch {
    Set-PreviewSecrets @{MSA_VERCEL_ENABLED='false'}
    throw 'Cloud verification failed. Vercel disabled. Historical parameters remain available.'
  }
} finally {
  $headers.Clear()
  $settings.Clear()
}
