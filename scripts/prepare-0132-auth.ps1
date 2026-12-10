[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$Manifest,
  [ValidateSet('Inspect','Invite','Assign','Suspend','Attach')][string]$Phase = 'Inspect'
)
$ErrorActionPreference = 'Stop'
$ref = 'vhctztszenvqumicitxm'
$base = "https://$ref.supabase.co"
$link = Join-Path (Split-Path $PSScriptRoot) 'supabase/.temp/project-ref'
if ((Get-Content $link -Raw).Trim() -cne $ref) { throw 'Unexpected worktree target.' }
$path = (Resolve-Path -LiteralPath $Manifest).Path
$private = Join-Path $env:LOCALAPPDATA 'QNexus0131'
if (!$path.StartsWith($private + [IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)) {
  throw 'Keep the manifest under LOCALAPPDATA/QNexus0131.'
}
$config = Get-Content -LiteralPath $path -Raw | ConvertFrom-Json
if ($config.projectRef -cne $ref) { throw 'Unexpected manifest target.' }
$site = [guid]$config.site
$project = [guid]$config.project
$otherSite = [guid]$config.otherSite
$otherProject = [guid]$config.otherProject
if ([guid]::Empty -in @($site,$project,$otherSite,$otherProject) -or $project -eq $otherProject) {
  throw 'Use distinct authorized test projects.'
}
$roles = [ordered]@{author='methodes';reviewer='qualite';approver='qualite';operator='operateur'
  outsider='operateur';suspended='operateur';revoked='operateur'}
$emails = @($roles.Keys | ForEach-Object { ([string]$config.accounts.$_).Trim().ToLowerInvariant() })
if (@($emails | Select-Object -Unique).Count -ne 7 -or
    @($emails | Where-Object { $_ -notmatch '^[^\s@]+@[^\s@]+\.[^\s@]+$' }).Count) {
  throw 'Provide seven distinct controlled test mailboxes.'
}
$provisioned = if ($Phase -eq 'Attach') {
  Get-Content -LiteralPath (Join-Path (Split-Path $path) 'auth-0132-passwords.dpapi.json') -Raw | ConvertFrom-Json
}
if ($Phase -eq 'Attach') {
  foreach ($actor in $roles.Keys) {
    if (!$provisioned.$actor.id -or $provisioned.$actor.email -ine $config.accounts.$actor) {
      throw "Missing Auth Admin provisioning proof for $actor."
    }
  }
}
$adminEmail = Read-Host 'Q-NEXUS test administrator email'
if ($adminEmail.Trim().ToLowerInvariant() -in $emails) { throw 'Use an administrator distinct from the test actors.' }
$key = Read-Host 'q-nexus-test publishable key (sb_publishable_)' -AsSecureString
$password = Read-Host 'Q-NEXUS test administrator password' -AsSecureString
$headers = @{}
$step = 'sign-in'

function Invoke-QNexus {
  param([string]$Route,$Body)
  $request = @{Uri=($base + $Route);Method='Post';MaximumRedirection=0;TimeoutSec=30
    Headers=$headers;ContentType='application/json';Body=(ConvertTo-Json -InputObject $Body -Compress)}
  try { Invoke-RestMethod @request }
  catch {
    $status = if ($_.Exception.Response) { [int]$_.Exception.Response.StatusCode } else { 'network' }
    throw "$step failed ($status). Check the test session, invitation configuration and permissions."
  }
}

try {
  $headers.apikey = [System.Net.NetworkCredential]::new('', $key).Password
  if ($headers.apikey -cnotmatch '^sb_publishable_[A-Za-z0-9_-]+$') { throw 'Use a publishable key.' }
  $session = Invoke-QNexus '/auth/v1/token?grant_type=password' @{
    email=$adminEmail;password=[System.Net.NetworkCredential]::new('', $password).Password
  }
  if (!$session.access_token) { throw 'No Auth session returned.' }
  $headers.Authorization = "Bearer $($session.access_token)"
  $step = 'admin directory'
  $directories = @{}
  $directories[$site] = Invoke-QNexus '/rest/v1/rpc/admin_annuaire' @{p_site=$site}
  if ($otherSite -ne $site) {
    $directories[$otherSite] = Invoke-QNexus '/rest/v1/rpc/admin_annuaire' @{p_site=$otherSite}
  }
  if ($project.ToString() -notin $directories[$site].projets.id -or
      $otherProject.ToString() -notin $directories[$otherSite].projets.id) { throw 'Test project not found in its site.' }

  foreach ($actor in $roles.Keys) {
    $step = "$Phase $actor"
    $actorSite = if ($actor -eq 'outsider') { $otherSite } else { $site }
    $actorProject = if ($actor -eq 'outsider') { $otherProject } else { $project }
    $wrongSite = if ($actor -eq 'outsider') { $site } else { $otherSite }
    $email = ([string]$config.accounts.$actor).Trim().ToLowerInvariant()
    $member = @($directories[$actorSite].membres | Where-Object email -eq $email)
    $otherAssignments = if ($wrongSite -ne $actorSite) {
      @($directories[$wrongSite].membres | Where-Object email -eq $email).affectations
    }
    if (@($otherAssignments | Where-Object { $_ }).Count -or $member.Count -gt 1) {
      throw "Unexpected directory memberships for $actor."
    }
    if ($Phase -eq 'Attach' -and !$member.Count) {
      $reply = Invoke-QNexus '/functions/v1/inviter-utilisateur' @{siteId=$actorSite;email=$email;type='interne'}
      if (!$reply.ok) { throw "Membership attachment not confirmed for $actor." }
      $directory = Invoke-QNexus '/rest/v1/rpc/admin_annuaire' @{p_site=$actorSite}
      $member = @($directory.membres | Where-Object email -eq $email)
    }
    if ($Phase -eq 'Attach' -and ($member.Count -ne 1 -or $member[0].id -cne $provisioned.$actor.id)) {
      throw "Directory identity does not match the provisioned Auth identity for $actor."
    }
    if (!$member.Count) {
      if ($Phase -eq 'Invite') {
        $reply = Invoke-QNexus '/functions/v1/inviter-utilisateur' @{siteId=$actorSite;email=$email;type='interne'}
        if (!$reply.ok) { throw "Invitation not confirmed for $actor." }
        [pscustomobject]@{Actor=$actor;Status='Invitation sent'}
      } elseif ($Phase -eq 'Inspect') {
        [pscustomobject]@{Actor=$actor;Status='Missing'}
      } else { throw "Missing membership for $actor." }
      continue
    }
    $member = $member[0]
    $assignments = @($member.affectations | Where-Object { $_ })
    if ($member.type -cne 'interne' -or @($assignments | Where-Object {
      $_.role -cne $roles[$actor] -or $_.projet_id -cne $actorProject.ToString()
    }).Count) { throw "Unexpected assignments for $actor. No permissions changed for this actor." }
    if ($Phase -eq 'Attach' -and $member.statut -eq 'invite' -and $member.modifiable -and $member.profil_statut -eq 'actif') {
      $null = Invoke-QNexus '/rest/v1/rpc/admin_modifier_membre' @{
        p_site=$actorSite;p_cible=$member.id;p_statut='actif'
      }
      $member.statut = 'actif'
    }
    if ($Phase -eq 'Attach' -and ($member.statut -ne 'actif' -or $member.profil_statut -ne 'actif')) {
      throw "Membership is not active for $actor."
    }
    if ($Phase -in 'Assign','Attach' -and !$assignments.Count) {
      if ($member.statut -ne 'actif' -or !$member.modifiable) { throw "Activate the invited membership for $actor first." }
      $null = Invoke-QNexus '/rest/v1/rpc/admin_modifier_affectation' @{
        p_site=$actorSite;p_cible=$member.id;p_role=$roles[$actor];p_projet=$actorProject;p_ajouter=$true
      }
      [pscustomobject]@{Actor=$actor;Status='Assigned';Role=$roles[$actor]}
    } elseif ($Phase -eq 'Suspend' -and $actor -eq 'suspended' -and $member.statut -eq 'actif') {
      if (!$member.modifiable -or $assignments.Count -ne 1) { throw 'The suspend fixture is not ready.' }
      $null = Invoke-QNexus '/rest/v1/rpc/admin_modifier_membre' @{
        p_site=$actorSite;p_cible=$member.id;p_statut='suspendu'
      }
      [pscustomobject]@{Actor=$actor;Status='suspendu';Role=$roles[$actor]}
    } else {
      [pscustomobject]@{Actor=$actor;Status=$member.statut;Assigned=($assignments.Count -eq 1)}
    }
  }
} finally {
  if ($headers.Authorization) {
    $step = 'test administrator session cleanup'
    try { $null = Invoke-QNexus '/auth/v1/logout?scope=local' @{} }
    catch { Write-Warning 'Close the test administrator session through Q-NEXUS.' }
  }
  $headers.Clear()
  $session = $null
  $key.Dispose()
  $password.Dispose()
}
