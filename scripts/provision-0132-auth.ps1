[CmdletBinding()]
param([Parameter(Mandatory)][string]$Manifest,[switch]$ProbeOnly)
$ErrorActionPreference = 'Stop'
$ref = 'vhctztszenvqumicitxm'
$link = Join-Path (Split-Path $PSScriptRoot) 'supabase/.temp/project-ref'
if ((Get-Content $link -Raw).Trim() -cne $ref) { throw 'Unexpected worktree target.' }
$path = (Resolve-Path -LiteralPath $Manifest).Path
$private = Join-Path $env:LOCALAPPDATA 'QNexus0131'
if (!$path.StartsWith($private + [IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)) {
  throw 'Keep the manifest under LOCALAPPDATA/QNexus0131.'
}
$config = Get-Content -LiteralPath $path -Raw | ConvertFrom-Json
if ($config.projectRef -cne $ref) { throw 'Unexpected manifest target.' }
$actors = 'author','reviewer','approver','operator','outsider','suspended','revoked'
$missingAliases = @($actors | Where-Object { !([string]$config.accounts.$_).Trim() })
if (!$ProbeOnly -and $missingAliases.Count) {
  $mailbox = (Read-Host 'Controlled test mailbox with plus aliases enabled').Trim().ToLowerInvariant()
  if ($mailbox -notmatch '^([a-z0-9._-]+)@([a-z0-9.-]+\.[a-z]{2,})$') { throw 'Use a controlled base mailbox.' }
  $local = $Matches[1]
  $domain = $Matches[2]
  foreach ($actor in $missingAliases) { $config.accounts.$actor = "$local+qnexus0132-$actor@$domain" }
}
$emails = @($actors | ForEach-Object { ([string]$config.accounts.$_).Trim().ToLowerInvariant() })
if (!$ProbeOnly -and (@($emails | Select-Object -Unique).Count -ne 7 -or @($emails | Where-Object {$_ -notmatch '^[^\s@]+@[^\s@]+\.[^\s@]+$'}).Count)) {
  throw 'Use exactly seven distinct controlled test aliases.'
}
if (!$ProbeOnly -and (Read-Host 'Confirm all seven manifest addresses are controlled fictitious fixtures [YES]') -cne 'YES') {
  throw 'Controlled test aliases have not been confirmed.'
}
$vaultPath = Join-Path (Split-Path $path) 'auth-0132-passwords.dpapi.json'
$vault = [ordered]@{}
if (!$ProbeOnly -and (Test-Path -LiteralPath $vaultPath)) {
  $saved = Get-Content -LiteralPath $vaultPath -Raw | ConvertFrom-Json
  foreach ($item in $saved.PSObject.Properties) { $vault[$item.Name] = $item.Value }
}
$secret = Read-Host 'Secret API key of q-nexus-test (sb_secret_)' -AsSecureString
$headers = @{}
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
$step = 'list users'
function Invoke-AuthAdmin {
  param([string]$Method,[string]$Route,$Body)
  $request = @{Uri="https://$ref.supabase.co/auth/v1/admin/users$Route";Method=$Method
    Headers=$headers;UserAgent='QNexus-AuthAdmin/1.0 (PowerShell local administration)'
    UseBasicParsing=$true;MaximumRedirection=0;TimeoutSec=30}
  if ($null -ne $Body) {
    $request.ContentType = 'application/json'
    $request.Body = ConvertTo-Json -InputObject $Body -Compress
  }
  try { Invoke-RestMethod @request }
  catch {
    $status = if ($_.Exception.Response) { [int]$_.Exception.Response.StatusCode } else { 'network' }
    $detail = if ($status -eq 401) { ' Verify that the supplied secret key belongs to q-nexus-test.' } else { '' }
    throw "Auth Admin $step failed ($status).$detail"
  }
}
try {
  $headers.apikey = [System.Net.NetworkCredential]::new('', $secret).Password
  if ($headers.apikey -cnotmatch '^sb_secret_[A-Za-z0-9_-]+$') { throw 'Use the test project secret API key.' }
  $found = @{}
  $batch = Invoke-AuthAdmin GET '?page=1&per_page=100' $null
  if ($null -eq $batch.users) { throw 'Unexpected Auth Admin user list.' }
  if ($ProbeOnly) {
    [pscustomobject]@{Target=$ref;AuthAdminGetVerified=$true}
    return
  }
  $config | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $path -Encoding UTF8
  for ($page=1; $page -le 100; $page++) {
    if ($page -gt 1) { $batch = Invoke-AuthAdmin GET "?page=$page&per_page=100" $null }
    if ($null -eq $batch.users) { throw 'Unexpected Auth Admin user list.' }
    foreach ($user in $batch.users) {
      if ($user.email -notin $emails) { continue }
      if ($found.ContainsKey($user.email)) { throw 'Ambiguous fixture identity.' }
      $found[$user.email] = $user
    }
    if ($batch.users.Count -lt 100 -or $found.Count -eq 7) { break }
    if ($page -eq 100) { throw 'Auth user search did not complete.' }
  }
  foreach ($actor in $actors) {
    $email = ([string]$config.accounts.$actor).Trim().ToLowerInvariant()
    $entry = $vault[$actor]
    if ($entry -and $entry.email -cne $email) { throw "Stored alias changed for $actor." }
    $user = $found[$email]
    if ($user -and (!$user.email_confirmed_at -or $user.deleted_at -or
        ($user.banned_until -and [DateTimeOffset]$user.banned_until -gt [DateTimeOffset]::UtcNow))) {
      throw "Existing fixture $actor is not a confirmed, available account."
    }
    if (!$entry) {
      $credential = if ($user) { Read-Host "Existing fixture password for $actor" -AsSecureString } else {
        $bytes = New-Object byte[] 36
        $rng.GetBytes($bytes)
        try { ConvertTo-SecureString ([Convert]::ToBase64String($bytes) + 'aA1!') -AsPlainText -Force }
        finally { [Array]::Clear($bytes,0,$bytes.Length) }
      }
      try { $vault[$actor] = [ordered]@{email=$email;password=($credential | ConvertFrom-SecureString);id=$null} }
      finally { $credential.Dispose() }
      $vault | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $vaultPath -Encoding UTF8
      $entry = $vault[$actor]
    }
    if ($entry.id -and (!$user -or $entry.id -cne $user.id)) { throw "Recorded fixture identity changed for $actor." }
    $created = !$user
    if ($created) {
      $step = "create $actor"
      $credential = ConvertTo-SecureString $entry.password
      try {
        $user = Invoke-AuthAdmin POST '' @{email=$email;email_confirm=$true
          password=[System.Net.NetworkCredential]::new('', $credential).Password}
      } finally { $credential.Dispose() }
    }
    if (!$user.id -or !$user.email_confirmed_at -or $user.email -ine $email) { throw "Unverified fixture $actor." }
    $entry.id = $user.id
    $vault | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath $vaultPath -Encoding UTF8
    [pscustomobject]@{Actor=$actor;Confirmed=$true;Created=$created}
  }
} finally {
  $headers.Clear()
  $secret.Dispose()
  $rng.Dispose()
}
