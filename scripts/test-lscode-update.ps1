[CmdletBinding()]
param([ValidateSet('All', 'Portable', 'Release')] [string] $Suite = 'All')

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot -Parent
$helper = Join-Path $PSScriptRoot 'Update-LSCode.ps1'
$windowsPowerShell = Join-Path $env:WINDIR 'System32\WindowsPowerShell\v1.0\powershell.exe'
$exeName = 'LSCode.WebView.exe'
$manifestName = 'lscode-portable.json'
$failures = [System.Collections.Generic.List[string]]::new()
$checks = [System.Collections.Generic.List[string]]::new()

function Assert-True([bool] $Condition, [string] $Message) {
    if (-not $Condition) { throw $Message }
}

function Test-Case([string] $Name, [scriptblock] $Test) {
    $checks.Add($Name)
    try {
        & $Test
        Write-Host "PASS $Name"
    } catch {
        $failures.Add("$Name - $($_.Exception.Message)")
        Write-Host "FAIL $($failures[$failures.Count - 1])"
    }
}

function Get-FileDigest([string] $Path) {
    (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash
}

function Write-Json([string] $Path, $Data) {
    $Data | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $Path -Encoding UTF8
}

function New-FixturePayload([string] $Path, [string] $Version, [string] $Behavior, [string] $OwnedFile) {
    $null = New-Item -ItemType Directory -Path (Join-Path $Path 'assets') -Force
    $target = Join-Path $Path $exeName
    & $compiler /nologo /target:winexe /platform:x64 "/out:$target" $sourcePath
    Assert-True ($LASTEXITCODE -eq 0) 'Could not build the fixture EXE.'
    Set-Content -LiteralPath (Join-Path $Path 'fixture-mode.txt') -Value $Behavior
    Set-Content -LiteralPath (Join-Path $Path $OwnedFile) -Value "package data $Version"
    Set-Content -LiteralPath (Join-Path $Path 'appsettings.json') -Value '{}'
    Write-Json (Join-Path $Path $manifestName) @{
        version = $Version
        files = @($exeName, $manifestName, 'fixture-mode.txt', $OwnedFile)
    }
}

function New-Fixture([string] $Name, [string] $Behavior = 'ready') {
    $path = Join-Path $fixtureRoot $Name
    $install = Join-Path $path ('Installed ' + [char]0x1EE9 + 'ng d' + [char]0x1EE5 + 'ng')
    $prepared = Join-Path $path 'Prepared payload'
    $signals = Join-Path $path 'signals'
    $null = New-Item -ItemType Directory -Path $signals -Force
    New-FixturePayload $install '99.0.1' 'exit' 'assets/old.txt'
    New-FixturePayload $prepared '99.0.2' $Behavior 'assets/new.txt'
    Set-Content -LiteralPath (Join-Path $install 'appsettings.json') -Value '{"fixture":"keep these bytes"}'
    Set-Content -LiteralPath (Join-Path $install 'assets/custom.txt') -Value 'custom data in a managed directory'
    $null = New-Item -ItemType Directory -Path (Join-Path $install 'profiles')
    Set-Content -LiteralPath (Join-Path $install 'profiles/sample.json') -Value '{"name":"sample profile"}'
    $env:LSCODE_UPDATE_FIXTURE_SIGNALS = $signals
    [pscustomobject]@{
        Path = $path
        Install = $install
        Prepared = $prepared
        Version = '99.0.2'
        Signals = $signals
        State = Join-Path $path 'state'
        Original = Get-Snapshot $install
        Processes = [System.Collections.Generic.List[System.Diagnostics.Process]]::new()
    }
}

function Get-Snapshot([string] $Install) {
    $snapshot = @{}
    foreach ($file in Get-ChildItem -LiteralPath $Install -File -Recurse -Force) {
        $relative = $file.FullName.Substring($Install.Length + 1).Replace('\', '/')
        $snapshot[$relative] = Get-FileDigest $file.FullName
    }
    $snapshot
}

function Assert-Snapshot([string] $Install, [hashtable] $Expected) {
    $actual = Get-Snapshot $Install
    Assert-True ($actual.Count -eq $Expected.Count) "File set changed. Expected $($Expected.Keys -join ', '), got $($actual.Keys -join ', ')."
    foreach ($relative in $Expected.Keys) {
        Assert-True ($actual[$relative] -eq $Expected[$relative]) "File bytes changed for $relative."
    }
}

function Start-Update($Fixture, [int] $Timeout = 4, [int] $AppPid = 0, [switch] $Recover, [int] $BuildNumber = 0) {
    $requestPath = Join-Path $Fixture.Path ("request-{0}.json" -f [Guid]::NewGuid())
    $request = @{
        mode = 'portable'
        installDirectory = $Fixture.Install
        preparedPath = $Fixture.Prepared
        stateDirectory = $Fixture.State
        appPid = $AppPid
        timeoutSeconds = $Timeout
        version = $Fixture.Version
    }
    if ($PSBoundParameters.ContainsKey('BuildNumber')) { $request.buildNumber = $BuildNumber }
    Write-Json $requestPath $request
    $arguments = "-NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$helper`" -RequestPath `"$requestPath`""
    if ($Recover) { $arguments += ' -Recover' }
    $process = Start-Process -FilePath $windowsPowerShell -ArgumentList $arguments -WorkingDirectory $Fixture.Path `
        -RedirectStandardOutput "$requestPath.stdout" -RedirectStandardError "$requestPath.stderr" -PassThru
    $null = $process.Handle
    $Fixture.Processes.Add($process)
    [pscustomobject]@{ Process = $process; Request = $requestPath }
}

function Assert-UpdateExit($Update, [bool] $Success) {
    Assert-True ($Update.Process.WaitForExit(30000)) 'The updater did not exit within 30 seconds.'
    $code = $Update.Process.ExitCode
    if (($code -eq 0) -ne $Success) {
        $log = Get-Content -LiteralPath "$($Update.Request).stdout", "$($Update.Request).stderr" -Raw
        throw "Unexpected updater exit code $code. $log"
    }
}

function Wait-ForSignal([string] $Path) {
    $deadline = [DateTime]::UtcNow.AddSeconds(20)
    do {
        if (Test-Path -LiteralPath $Path) {
            try {
                $value = Get-Content -LiteralPath $Path -Raw
                if ($value -match '^\d+$') { return [int] $value }
            } catch [System.IO.IOException] {}
        }
        Start-Sleep -Milliseconds 30
    } while ([DateTime]::UtcNow -lt $deadline)
    throw "The fixture EXE did not report startup at $Path."
}

function Stop-FixtureApp($Fixture) {
    $path = Join-Path $Fixture.Install $exeName
    foreach ($process in Get-Process -Name ([IO.Path]::GetFileNameWithoutExtension($exeName)) -ErrorAction SilentlyContinue) {
        if (!$process.HasExited -and $process.Path -eq $path) {
            $process.Kill()
            $null = $process.WaitForExit(5000)
        }
    }
}

function Use-Fixture([string] $Name, [string] $Behavior, [scriptblock] $Test) {
    $fixture = New-Fixture $Name $Behavior
    try {
        & $Test $fixture
    } finally {
        foreach ($process in $fixture.Processes) {
            if (!$process.HasExited) { $process.Kill(); $null = $process.WaitForExit(5000) }
            $process.Dispose()
        }
        Stop-FixtureApp $fixture
    }
}

function Assert-Version($Fixture, [string] $Version) {
    $manifest = Get-Content -LiteralPath (Join-Path $Fixture.Install $manifestName) -Raw | ConvertFrom-Json
    Assert-True ($manifest.version -eq $Version) "Installed manifest version is $($manifest.version), expected $Version."
}

if ($Suite -in @('All', 'Portable')) {
    Test-Case 'P3 portable updater entry point' {
        Assert-True (Test-Path -LiteralPath $helper -PathType Leaf) 'scripts/Update-LSCode.ps1 is missing.'
    }
    if (Test-Path -LiteralPath $helper -PathType Leaf) {
        $fixtureRoot = Join-Path $repo ("artifacts\update-fixtures\{0}" -f [Guid]::NewGuid())
        $null = New-Item -ItemType Directory -Path $fixtureRoot -Force
        $compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
        $sourcePath = Join-Path $fixtureRoot 'FixtureApp.cs'
        @'
using System;
using System.Diagnostics;
using System.IO;
using System.Threading;

static class FixtureApp
{
    static void Main(string[] args)
    {
        var signals = Environment.GetEnvironmentVariable("LSCODE_UPDATE_FIXTURE_SIGNALS");
        if (args.Length == 0 || String.IsNullOrEmpty(signals)) return;
        var pid = Process.GetCurrentProcess().Id;
        if (args[0] == "--hold")
        {
            File.WriteAllText(Path.Combine(signals, "old.txt"), pid.ToString());
            Thread.Sleep(45000);
            return;
        }
        if (args.Length != 2 || args[0] != "--update-ready" || !Path.IsPathRooted(args[1])) return;
        var mode = File.ReadAllText(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "fixture-mode.txt")).Trim();
        File.WriteAllText(Path.Combine(signals, "candidate.txt"), pid.ToString());
        if (mode == "exit") return;
        if (mode == "gate")
        {
            var deadline = DateTime.UtcNow.AddSeconds(35);
            while (!File.Exists(Path.Combine(signals, "continue.txt")) && DateTime.UtcNow < deadline)
                Thread.Sleep(25);
        }
        if (mode != "silent")
        {
            var markerPid = mode == "wrong-pid" ? pid + 1 : pid;
            File.WriteAllText(args[1] + ".fixture", "{\"pid\":" + markerPid + "}");
            File.Move(args[1] + ".fixture", args[1]);
        }
        Thread.Sleep(45000);
    }
}
'@ | Set-Content -LiteralPath $sourcePath -Encoding UTF8

        $priorSignals = $env:LSCODE_UPDATE_FIXTURE_SIGNALS
        try {
            Test-Case 'P3 two upgrades keep the EXE path, configuration, profile, and custom file' {
                Use-Fixture 'two upgrades' 'ready' {
                    param($f)
                    $expected = Get-Snapshot $f.Prepared
                    foreach ($relative in @('appsettings.json', 'profiles/sample.json', 'assets/custom.txt')) {
                        $expected[$relative] = $f.Original[$relative]
                    }
                    Assert-UpdateExit (Start-Update $f) $true
                    $candidateId = Wait-ForSignal (Join-Path $f.Signals 'candidate.txt')
                    Assert-True ((Get-Process -Id $candidateId).Path -eq (Join-Path $f.Install $exeName)) 'The candidate did not open from the original EXE path.'
                    Assert-Snapshot $f.Install $expected
                    Assert-Version $f '99.0.2'
                    Stop-FixtureApp $f

                    $f.Prepared = Join-Path $f.Path 'Second payload'
                    $f.Version = '99.0.3'
                    New-FixturePayload $f.Prepared $f.Version 'ready' 'assets/second.txt'
                    $expected = Get-Snapshot $f.Prepared
                    foreach ($relative in @('appsettings.json', 'profiles/sample.json', 'assets/custom.txt')) {
                        $expected[$relative] = $f.Original[$relative]
                    }
                    Assert-UpdateExit (Start-Update $f) $true
                    Assert-Snapshot $f.Install $expected
                    Assert-Version $f '99.0.3'
                }
            }

            Test-Case 'P3 new installation settings are seeded when missing' {
                Use-Fixture 'seed settings' 'ready' {
                    param($f)
                    Remove-Item -LiteralPath (Join-Path $f.Install 'appsettings.json')
                    $expected = Get-FileDigest (Join-Path $f.Prepared 'appsettings.json')
                    Assert-UpdateExit (Start-Update $f) $true
                    Assert-True ((Get-FileDigest (Join-Path $f.Install 'appsettings.json')) -eq $expected) 'The portable template was not seeded.'
                }
            }

            Test-Case 'P3 portable hotfix installs a newer build of the same version only' {
                Use-Fixture 'same version hotfix' 'ready' {
                    param($f)
                    $f.Version = '99.0.1'
                    $installedManifest = Join-Path $f.Install $manifestName
                    $installed = Get-Content -LiteralPath $installedManifest -Raw | ConvertFrom-Json -AsHashtable
                    $installed.buildNumber = 1
                    Write-Json $installedManifest $installed
                    $preparedManifest = Join-Path $f.Prepared $manifestName
                    $offered = Get-Content -LiteralPath $preparedManifest -Raw | ConvertFrom-Json -AsHashtable
                    $offered.version = $f.Version
                    $offered.buildNumber = 2
                    Write-Json $preparedManifest $offered
                    $before = Get-Snapshot $f.Install
                    Assert-UpdateExit (Start-Update $f -BuildNumber 1) $false
                    Assert-Snapshot $f.Install $before
                    Assert-UpdateExit (Start-Update $f -BuildNumber 2) $true
                    Assert-Version $f '99.0.1'
                    Assert-True ((Get-Content -LiteralPath $installedManifest -Raw | ConvertFrom-Json).buildNumber -eq 2) 'The installed build number is not 2.'
                    Stop-FixtureApp $f
                    $before = Get-Snapshot $f.Install
                    Assert-UpdateExit (Start-Update $f -BuildNumber 2) $false
                    Assert-Snapshot $f.Install $before
                }
            }

            foreach ($behavior in @('exit', 'silent', 'wrong-pid')) {
                Test-Case "P3 failed startup ($behavior) restores the original install" {
                    Use-Fixture "failed $behavior" $behavior {
                        param($f)
                        Assert-UpdateExit (Start-Update $f) $false
                        $candidateId = Wait-ForSignal (Join-Path $f.Signals 'candidate.txt')
                        Assert-True ($null -eq (Get-Process -Id $candidateId -ErrorAction SilentlyContinue)) 'The failed candidate was still running after rollback.'
                        Assert-Snapshot $f.Install $f.Original
                    }
                }
            }

            Test-Case 'P3 unmanaged destination collision fails before modifying the install' {
                Use-Fixture 'collision' 'ready' {
                    param($f)
                    Set-Content -LiteralPath (Join-Path $f.Install 'assets/new.txt') -Value 'user-owned conflicting data'
                    $expected = Get-Snapshot $f.Install
                    Assert-UpdateExit (Start-Update $f) $false
                    Assert-Snapshot $f.Install $expected
                }
            }

            foreach ($sameContents in @($true, $false)) {
                Test-Case "P3 unlisted .NET DAC alias (matching contents: $sameContents)" {
                    Use-Fixture "unlisted DAC alias $sameContents" 'ready' {
                        param($f)
                        $alias = 'mscordaccore_amd64_amd64_10.0.1526.53008.dll'
                        $destination = Join-Path $f.Install $alias
                        $source = Join-Path $f.Prepared $alias
                        Set-Content -LiteralPath $source -Value 'fixture package DAC'
                        if ($sameContents) { Copy-Item -LiteralPath $source -Destination $destination }
                        else { Set-Content -LiteralPath $destination -Value 'different local contents' }
                        $manifestPath = Join-Path $f.Prepared $manifestName
                        $manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
                        $manifest.files = @($manifest.files) + $alias
                        Write-Json $manifestPath $manifest
                        $expected = Get-Snapshot $f.Install

                        Assert-UpdateExit (Start-Update $f) $sameContents
                        if ($sameContents) {
                            $installed = Get-Content -LiteralPath (Join-Path $f.Install $manifestName) -Raw | ConvertFrom-Json
                            Assert-True ($installed.version -eq $f.Version -and $installed.files -contains $alias) 'The matching alias was not adopted by the new manifest.'
                            Assert-True ((Get-FileDigest $destination) -eq $expected[$alias]) 'The matching alias bytes changed.'
                            Assert-True ((Get-FileDigest (Join-Path $f.Install 'appsettings.json')) -eq $expected['appsettings.json']) 'Settings changed during DAC alias adoption.'
                        } else { Assert-Snapshot $f.Install $expected }
                    }
                }
            }

            Test-Case 'P3 locked owned file fails without changing the install' {
                Use-Fixture 'locked file' 'ready' {
                    param($f)
                    $locked = [IO.File]::Open((Join-Path $f.Install 'assets/old.txt'), 'Open', 'Read', 'None')
                    try { Assert-UpdateExit (Start-Update $f -Timeout 2) $false }
                    finally { $locked.Dispose() }
                    Assert-Snapshot $f.Install $f.Original
                }
            }

            Test-Case 'P3 update waits for the specified old app and leaves the install unchanged on timeout' {
                Use-Fixture 'running old app' 'ready' {
                    param($f)
                    $oldApp = Start-Process -FilePath (Join-Path $f.Install $exeName) -ArgumentList '--hold' -PassThru
                    $f.Processes.Add($oldApp)
                    $null = Wait-ForSignal (Join-Path $f.Signals 'old.txt')
                    Assert-UpdateExit (Start-Update $f -Timeout 2 -AppPid $oldApp.Id) $false
                    Assert-True (!$oldApp.HasExited) 'The updater killed the old application instead of waiting for it to exit.'
                    Assert-Snapshot $f.Install $f.Original
                }
            }

            Test-Case 'P3 concurrent request fails while the first candidate waits for readiness' {
                Use-Fixture 'concurrent' 'gate' {
                    param($f)
                    $expected = Get-Snapshot $f.Prepared
                    foreach ($relative in @('appsettings.json', 'profiles/sample.json', 'assets/custom.txt')) {
                        $expected[$relative] = $f.Original[$relative]
                    }
                    $first = Start-Update $f -Timeout 25
                    $null = Wait-ForSignal (Join-Path $f.Signals 'candidate.txt')
                    Assert-UpdateExit (Start-Update $f -Timeout 2) $false
                    Assert-True (!$first.Process.HasExited) 'The second request outlasted or interrupted the first update.'
                    Set-Content -LiteralPath (Join-Path $f.Signals 'continue.txt') -Value 'ready'
                    Assert-UpdateExit $first $true
                    Assert-Snapshot $f.Install $expected
                }
            }

            Test-Case 'P3 interruption with a running candidate recovers the old install and recovery is repeatable' {
                Use-Fixture 'interrupted' 'silent' {
                    param($f)
                    $interrupted = Start-Update $f -Timeout 25
                    $candidateId = Wait-ForSignal (Join-Path $f.Signals 'candidate.txt')
                    $interrupted.Process.Kill()
                    Assert-True ($interrupted.Process.WaitForExit(5000)) 'The interrupted helper remained alive.'
                    Assert-Version $f '99.0.2'
                    Assert-UpdateExit (Start-Update $f -Recover) $true
                    Assert-True ($null -eq (Get-Process -Id $candidateId -ErrorAction SilentlyContinue)) 'Recovery left the candidate running.'
                    Assert-Snapshot $f.Install $f.Original
                    Assert-UpdateExit (Start-Update $f -Recover) $true
                    Assert-Snapshot $f.Install $f.Original
                }
            }

            Test-Case 'P3 recovery resumes after a partial apply and an interrupted rollback' {
                Use-Fixture 'partially-applied' 'ready' {
                    param($f)
                    $backup = Join-Path $f.State 'update-backup'
                    $null = New-Item -ItemType Directory -Path (Join-Path $backup 'assets') -Force
                    foreach ($path in @('assets/old.txt', 'fixture-mode.txt')) {
                        Copy-Item -LiteralPath (Join-Path $f.Install $path) -Destination (Join-Path $backup $path)
                    }
                    Remove-Item -LiteralPath (Join-Path $f.Install 'assets/old.txt')
                    Set-Content -LiteralPath (Join-Path $f.Install 'fixture-mode.txt') -Value 'partially replaced'
                    Set-Content -LiteralPath (Join-Path $f.Install 'assets/new.txt') -Value 'newly created'
                    Write-Json (Join-Path $f.State 'update-journal.json') @{
                        installDirectory = $f.Install
                        phase = 'applying'
                        markerPath = Join-Path $f.State ('ready-' + [guid]::NewGuid().ToString('N') + '.json')
                        candidatePid = 0; candidateStarted = '0'; touched = 3
                        entries = @(
                            @{ path = 'assets/old.txt'; existed = $true }
                            @{ path = 'fixture-mode.txt'; existed = $true }
                            @{ path = 'assets/new.txt'; existed = $false }
                        )
                    }
                    $locked = [IO.File]::Open((Join-Path $f.Install 'fixture-mode.txt'), 'Open', 'ReadWrite', 'None')
                    try { Assert-UpdateExit (Start-Update $f -Recover) $false }
                    finally { $locked.Dispose() }
                    Assert-True (!(Test-Path -LiteralPath (Join-Path $f.Install 'assets/new.txt'))) 'Rollback did not reach its first restoration step.'
                    Assert-True (Test-Path -LiteralPath (Join-Path $f.State 'update-journal.json')) 'Failed rollback lost its durable journal.'
                    Assert-UpdateExit (Start-Update $f -Recover) $true
                    Assert-Snapshot $f.Install $f.Original
                }
            }

            Test-Case 'P3 recovering after the committed marker only cleans up the old backup' {
                Use-Fixture 'committed-cleanup' 'ready' {
                    param($f)
                    $backup = Join-Path $f.State 'update-backup'
                    $null = New-Item -ItemType Directory -Path $backup -Force
                    Copy-Item -LiteralPath (Join-Path $f.Install 'fixture-mode.txt') -Destination $backup
                    Set-Content -LiteralPath (Join-Path $f.Install 'fixture-mode.txt') -Value 'new version accepted'
                    $committed = Get-Snapshot $f.Install
                    Write-Json (Join-Path $f.State 'update-journal.json') @{
                        installDirectory = $f.Install
                        phase = 'committed'
                        markerPath = Join-Path $f.State ('ready-' + [guid]::NewGuid().ToString('N') + '.json')
                        candidatePid = 0; candidateStarted = '0'; touched = 1
                        entries = @(@{ path = 'fixture-mode.txt'; existed = $true })
                    }
                    Assert-UpdateExit (Start-Update $f -Recover) $true
                    Assert-Snapshot $f.Install $committed
                    Assert-True (!(Test-Path -LiteralPath $backup)) 'Committed transaction did not finish cleaning up.'
                }
            }
        } finally {
            $env:LSCODE_UPDATE_FIXTURE_SIGNALS = $priorSignals
        }
        Write-Host "Fixture logs at $fixtureRoot"
    }
}

if ($Suite -in @('All', 'Release')) {
    Test-Case 'P1 Inno uses a supplied version and preserves existing settings' {
        $installer = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'LSCode.WebView.iss') -Raw
        Assert-True ($installer -match '(?im)^\s*AppVersion\s*=\s*\{#\w+\}\s*$') 'Inno AppVersion must use a supplied version.'
        Assert-True ($installer -match '(?im)^\s*AppId\s*=\s*LSCode\.WebView\s*$') 'Inno upgrades must retain the existing AppId.'
        Assert-True ($installer -match '(?im)^\s*Source:\s*"[^"\r\n]*\*"[^\r\n]*\bExcludes:\s*"[^"\r\n]*\bappsettings\.json\b') 'The payload wildcard must exclude appsettings.json.'
        Assert-True ($installer -match '(?im)^\s*Source:\s*"[^"\r\n]*appsettings\.json"[^\r\n]*\bonlyifdoesntexist\b') 'Inno must seed appsettings.json only when it is missing.'
    }

    Test-Case 'P5 release workflow gates a serialized publication on a validated Windows build' {
        $workflowPath = Join-Path $repo '.github/workflows/release.yml'
        Assert-True (Test-Path -LiteralPath $workflowPath -PathType Leaf) '.github/workflows/release.yml is missing.'
        $workflow = Get-Content -LiteralPath $workflowPath -Raw
        Assert-True ($workflow -match '(?im)^\s*push:' -and $workflow -match '(?im)^\s*(?:branches:\s*\[\s*["'']?main\b|-\s*["'']?main\b)') 'The release must run on pushes to main.'
        Assert-True ($workflow -match '(?im)^\s*runs-on:\s*windows-\S+') 'The release build must run on Windows.'
        Assert-True ($workflow -match '(?im)build-webview\.ps1[^\r\n]*(?=.*-Test\b)(?=.*-Publish\b)') 'The workflow must run the existing tested Windows publish entry point.'
        Assert-True ($workflow -match '(?im)^\s+needs:\s*\S+') 'Publication must depend on a successful build and package job.'
        Assert-True ($workflow -match '(?im)^\s+queue:\s*max\s*$') 'Publication must queue pending releases.'
        $writeGrants = [regex]::Matches($workflow, '(?im)^([ \t]+)contents:\s*write\s*$')
        Assert-True ($writeGrants.Count -eq 1 -and $writeGrants[0].Groups[1].Length -gt 2) 'Contents write permission must be granted once at job scope.'
    }
}

Write-Host "$($checks.Count - $failures.Count)/$($checks.Count) checks passed."
if ($failures.Count -gt 0) { exit 1 }
