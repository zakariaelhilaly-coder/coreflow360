[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Python,
    [Parameter(Mandatory)][string]$Cloudflared,
    [Parameter(Mandatory)][string]$Supabase,
    [Parameter(Mandatory)][string]$StudyIds,
    [ValidateRange(1,30)][int]$Minutes = 10,
    [string]$ReadyFile,
    [string]$StopFile
)
$ErrorActionPreference = 'Stop'
$project = 'vhctztszenvqumicitxm'
$names = @('MSA_ENGINE_URL', 'MSA_ENGINE_TOKEN', 'MSA_ENGINE_DEMO_STUDIES')
$ids = $StudyIds.Split(',') | ForEach-Object { ([guid]::Parse($_.Trim())).ToString() }
if (!$ids -or $ids.Count -gt 100) { throw 'Provide fixture study IDs on q-nexus-test.' }
$Python = (Resolve-Path -LiteralPath $Python).Path
$Cloudflared = (Resolve-Path -LiteralPath $Cloudflared).Path
$Supabase = (Resolve-Path -LiteralPath $Supabase).Path
$server = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../backend/msa-python/server.py')).Path
if (Get-NetTCPConnection -LocalPort 8181 -State Listen -ErrorAction SilentlyContinue) {
    throw 'Port 8181 is already in use.'
}
function Invoke-CloudCli {
    $ErrorActionPreference = 'Continue'
    $output = & $Supabase @args 2>$null
    if ($LASTEXITCODE -ne 0) { throw 'Supabase command on q-nexus-test failed.' }
    return $output
}
function Get-RemoteSecretList {
    $raw = Invoke-CloudCli secrets list "--remote=$project" -o json
    $parsed = ($raw -join "`n") | ConvertFrom-Json
    if ($parsed.PSObject.Properties.Name -contains 'secrets') { return $parsed.secrets }
    return $parsed
}
if (@(Get-RemoteSecretList | Where-Object { $_.name -in $names }).Count) {
    throw 'An MSA secret is already present on q-nexus-test. The current session was left intact.'
}
$root = New-Item -ItemType Directory -Path (Join-Path ([IO.Path]::GetTempPath()) ('qnexus-msa-' + [guid]::NewGuid()))
$temp = $root.FullName
$passwordFile = Join-Path $temp 'secrets.env'
$engine = $null
$tunnel = $null
$didSet = $false
$old = [Environment]::GetEnvironmentVariable('MSA_ENGINE_TOKEN','Process')
$rng = [Security.Cryptography.RandomNumberGenerator]::Create()
$bytes = New-Object byte[] 48
try {
    $rng.GetBytes($bytes)
    $token = [Convert]::ToBase64String($bytes)
    [Environment]::SetEnvironmentVariable('MSA_ENGINE_TOKEN',$token,'Process')
    try {
        $engine = Start-Process -FilePath $Python -ArgumentList @('-B', ('"' + $server + '"')) -PassThru -WindowStyle Hidden
    } finally {
        [Environment]::SetEnvironmentVariable('MSA_ENGINE_TOKEN',$old,'Process')
    }
    $base = 'http://127.0.0.1:8181'
    $up = $false
    for ($i=0; $i -lt 50 -and !$up; $i++) {
        if ($engine.HasExited) { throw 'Python engine terminated.' }
        try { $up = (Invoke-WebRequest -UseBasicParsing "$base/health" -TimeoutSec 2).StatusCode -eq 200 }
        catch { Start-Sleep -Milliseconds 400 }
    }
    if (!$up) { throw 'Python engine did not become ready.' }

    foreach ($probe in @(@{Token='';Body='{}';Status=401}, @{Token='invalid';Body='{}';Status=401},
        @{Token=$token;Body='{"method":"biais","values":[1,2],"reference":1}';Status=200})) {
        $headers = @{}
        if ($probe.Token) { $headers.Authorization = 'Bearer ' + $probe.Token }
        try {
            $status = (Invoke-WebRequest -UseBasicParsing "$base/v1/analyze" -Method Post -Headers $headers -ContentType 'application/json' -Body $probe.Body -TimeoutSec 5).StatusCode
        } catch {
            if (!$_.Exception.Response) { throw ('Local HTTP check failed for expected status ' + $probe.Status + '.') }
            $status = [int]$_.Exception.Response.StatusCode
        }
        if ($status -ne $probe.Status) { throw "Unexpected local HTTP status: $status." }
    }
    $probeSocket = [Net.Sockets.TcpClient]::new('127.0.0.1',8181)
    try {
        $probeSocket.ReceiveTimeout=5000
        $probeStream=$probeSocket.GetStream()
        $request=[Text.Encoding]::ASCII.GetBytes("POST /v1/analyze HTTP/1.1`r`nHost: localhost`r`nAuthorization: Bearer $token`r`nContent-Type: application/json`r`nContent-Length: 2000001`r`n`r`n")
        $probeStream.Write($request,0,$request.Length)
        $reply=[IO.StreamReader]::new($probeStream)
        if ($reply.ReadLine() -notmatch '^HTTP/\S+ 413 ') { throw 'Oversize request was not refused.' }
    } finally { $probeSocket.Dispose() }
    Write-Output 'Local checks passed: token, body size and statistical response.'

    $tunnelLog = Join-Path $temp 'cloudflare.log'
    $config = Join-Path $temp 'config.yml'
    [IO.File]::WriteAllText($config,'{}')
    $tunnel = Start-Process -FilePath $Cloudflared -ArgumentList @('--no-autoupdate','--config',('"' + $config + '"'),
        'tunnel','--protocol','http2','--url',$base) -RedirectStandardError $tunnelLog -PassThru -WindowStyle Hidden
    $url = $null
    for ($i=0; $i -lt 130 -and !$url; $i++) {
        if ($tunnel.HasExited) { throw 'Cloudflare Quick Tunnel terminated before reporting its URL.' }
        $log = ''
        try {
            $stream = [IO.File]::Open($tunnelLog,[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::ReadWrite)
            $reader = [IO.StreamReader]::new($stream)
            try { $log = $reader.ReadToEnd() } finally { $reader.Dispose() }
        } catch [IO.IOException] { }
        $match = [regex]::Match($log,'https://[a-z0-9-]+\.trycloudflare\.com(?=\s|[|])')
        if ($match.Success) { $url = $match.Value }
        else { Start-Sleep -Milliseconds 500 }
    }
    if (!$url) { throw 'Cloudflare Quick Tunnel did not report a temporary URL.' }
    $publicReady = $false
    for ($i=0; $i -lt 24 -and !$publicReady; $i++) {
        try { $publicReady = (Invoke-WebRequest -UseBasicParsing "$url/health" -TimeoutSec 3).StatusCode -eq 200 }
        catch { Start-Sleep -Seconds 1 }
    }
    if (!$publicReady) { throw 'Temporary endpoint did not pass public HTTPS health check.' }
    $null = New-Item -ItemType File -Path $passwordFile
    $acl = Get-Acl -LiteralPath $passwordFile
    $acl.SetAccessRuleProtection($true,$false)
    $principal = [Security.Principal.WindowsIdentity]::GetCurrent().User
    $acl.SetAccessRule([Security.AccessControl.FileSystemAccessRule]::new($principal,'FullControl','Allow'))
    Set-Acl -LiteralPath $passwordFile -AclObject $acl
    [IO.File]::WriteAllLines($passwordFile,@(
        "MSA_ENGINE_URL=$url", "MSA_ENGINE_TOKEN=$token", "MSA_ENGINE_DEMO_STUDIES=$($ids -join ',')"
    ),[Text.UTF8Encoding]::new($false))
    $didSet = $true
    try {
        $null = Invoke-CloudCli secrets set "--remote=$project" --env-file $passwordFile --yes
        if ($LASTEXITCODE -ne 0) { throw 'Temporary secret registration failed.' }
    } finally { Remove-Item -LiteralPath $passwordFile -Force -ErrorAction SilentlyContinue }
    if ($ReadyFile) { [IO.File]::WriteAllText($ReadyFile,'ready') }
    Write-Output 'Temporary HTTPS access is ready on q-nexus-test.'
    $deadline = [DateTime]::UtcNow.AddMinutes($Minutes)
    while ([DateTime]::UtcNow -lt $deadline -and !($StopFile -and (Test-Path -LiteralPath $StopFile))) {
        if ($tunnel.HasExited -or $engine.HasExited) { throw 'A temporary process stopped during the session.' }
        Start-Sleep -Milliseconds 500
    }
} finally {
    if ($tunnel -and !$tunnel.HasExited) { Stop-Process -Id $tunnel.Id -Force -ErrorAction SilentlyContinue; $null=$tunnel.WaitForExit(3000) }
    if ($engine -and !$engine.HasExited) { Stop-Process -Id $engine.Id -Force -ErrorAction SilentlyContinue; $null=$engine.WaitForExit(3000) }
    $cleanupFailed = $false
    if ($didSet) {
        $cleanupFailed = $true
        for ($attempt=0; $attempt -lt 3; $attempt++) {
            try { $null = Invoke-CloudCli secrets unset "--remote=$project" --yes @names } catch { }
            try {
                if (!@(Get-RemoteSecretList | Where-Object { $_.name -in $names }).Count) {
                    $cleanupFailed=$false
                    Write-Output 'Temporary secrets removed and absence verified.'
                    break
                }
            } catch { }
            Start-Sleep -Seconds 1
        }
    }
    foreach ($file in @('secrets.env','cloudflare.log','config.yml')) {
        $candidate = Join-Path $temp $file
        if (Test-Path -LiteralPath $candidate) { Remove-Item -LiteralPath $candidate -Force }
    }
    Remove-Item -LiteralPath $temp -ErrorAction SilentlyContinue
    $rng.Dispose()
    [Array]::Clear($bytes,0,$bytes.Length)
    if ($cleanupFailed) { throw 'Tunnel closed. Temporary secret deletion could not be verified.' }
}
