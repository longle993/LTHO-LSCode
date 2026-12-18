[CmdletBinding()]
param(
    [Parameter(Mandatory)] [string] $RequestPath,
    [switch] $Recover,
    [switch] $KeepRecoveryCommand
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$exeName = 'LSCode.WebView.exe'
$manifestName = 'lscode-portable.json'
$configName = 'appsettings.json'

function Read-Json([string] $Path) {
    Get-Content -Raw -Encoding UTF8 -LiteralPath $Path | ConvertFrom-Json
}

function Full-Path([string] $Path) {
    if ($Path -notmatch '^(?:[A-Za-z]:[\\/]|\\\\[^\\]+\\[^\\]+\\)') {
        throw "Expected an absolute Windows path: $Path"
    }
    $full = [IO.Path]::GetFullPath($Path)
    if ($full.TrimEnd('\') -eq [IO.Path]::GetPathRoot($full).TrimEnd('\')) {
        throw "A volume root is not supported: $Path"
    }
    $full.TrimEnd('\')
}

function Path-Attributes([string] $Path) {
    try { [IO.File]::GetAttributes($Path) }
    catch [IO.FileNotFoundException] { $null }
    catch [IO.DirectoryNotFoundException] { $null }
}

function Assert-SafePath([string] $Path, [switch] $Directory) {
    $current = $Path
    $isDirectory = $Directory.IsPresent
    while ($current) {
        $attributes = Path-Attributes $current
        if ($null -ne $attributes) {
            if ($attributes -band [IO.FileAttributes]::ReparsePoint) { throw "Reparse point: $current" }
            if ([bool]($attributes -band [IO.FileAttributes]::Directory) -ne $isDirectory) {
                throw "Unexpected path type: $current"
            }
        }
        $current = [IO.Path]::GetDirectoryName($current)
        $isDirectory = $true
    }
}

function Disjoint([string] $First, [string] $Second) {
    if ($First -eq $Second -or $First.StartsWith("$Second\", [StringComparison]::OrdinalIgnoreCase) -or
        $Second.StartsWith("$First\", [StringComparison]::OrdinalIgnoreCase)) {
        throw "Update directories must be separate: $First and $Second"
    }
}

function Relative-File([string] $Path) {
    $normalized = $Path.Replace('/', '\')
    foreach ($segment in $normalized.Split('\')) {
        if (!$segment -or $segment -match '[<>:"|?*\x00-\x1f~]|[. ]$' -or
            $segment -match '^(CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³]) *(\.|$)') {
            throw "Unsafe manifest entry: $Path"
        }
    }
    $normalized
}

function Get-PackageVersion($Metadata) {
    $version = [version]::Parse($Metadata.version)
    $property = $Metadata.PSObject.Properties['buildNumber']
    $build = 0
    if ($null -ne $property) {
        $value = $property.Value
        if (($value -isnot [int] -and $value -isnot [long]) -or $value -lt 0 -or $value -gt 65534) {
            throw 'Invalid update build number.'
        }
        $build = [int]$value
    }
    if ($version.Build -lt 0 -or $version.Revision -ge 0) { throw 'Invalid update version.' }
    [version]::new($version.Major, $version.Minor, $version.Build, $build)
}

function Get-ExecutableVersion([string] $Path) {
    $info = [Diagnostics.FileVersionInfo]::GetVersionInfo($Path)
    [version]::new($info.FileMajorPart, $info.FileMinorPart, $info.FileBuildPart, $info.FilePrivatePart)
}

function Read-Manifest([string] $Root) {
    $path = Join-Path $Root $manifestName
    Assert-SafePath $path
    $manifest = Read-Json $path
    $files = [Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
    foreach ($entry in $manifest.files) {
        if ($entry -isnot [string]) { throw 'Invalid portable file entry.' }
        $relative = Relative-File $entry
        if ($relative -eq $configName -or !$files.Add($relative)) { throw "Invalid ownership: $relative" }
    }
    if (!$files.Contains($exeName) -or !$files.Contains($manifestName)) { throw 'Incomplete portable manifest.' }
    foreach ($relative in $files) {
        $parent = [IO.Path]::GetDirectoryName($relative)
        while ($parent) {
            if ($files.Contains($parent)) { throw "Manifest file has children: $parent" }
            $parent = [IO.Path]::GetDirectoryName($parent)
        }
    }
    [pscustomobject]@{ Version = (Get-PackageVersion $manifest); Files = $files }
}

function Write-Journal {
    $temp = "$journalPath.tmp"
    Assert-SafePath $temp
    $data = [Text.Encoding]::UTF8.GetBytes(($journal | ConvertTo-Json -Depth 6 -Compress))
    $stream = [IO.File]::Open($temp, 'Create', 'Write', 'None')
    try { $stream.Write($data, 0, $data.Length); $stream.Flush($true) }
    finally { $stream.Dispose() }
    for ($attempt = 0; ; ++$attempt) {
        try {
            if ([IO.File]::Exists($journalPath)) { [IO.File]::Replace($temp, $journalPath, [NullString]::Value) }
            else { [IO.File]::Move($temp, $journalPath) }
            return
        } catch [IO.IOException] {
            # Startup may briefly hold the existing journal open while checking the marker.
            if ($attempt -ge 10 -or ($_.Exception.GetBaseException().HResult -band 0xffff) -ne 32) { throw }
            Start-Sleep -Milliseconds 50
        }
    }
}

function Get-InstalledProcess {
    Get-Process -Name ([IO.Path]::GetFileNameWithoutExtension($exeName)) -ErrorAction SilentlyContinue |
        Where-Object { !$_.HasExited -and (!$_.Path -or $_.Path -eq $exePath) }
}

function Wait-ForExit([int] $RequestedPid) {
    $deadline = [DateTime]::UtcNow.AddSeconds($timeout)
    do {
        $requested = $null
        if ($RequestedPid -gt 0) { $requested = Get-Process -Id $RequestedPid -ErrorAction SilentlyContinue }
        if (!$requested -and @(Get-InstalledProcess).Count -eq 0) { return }
        Start-Sleep -Milliseconds 100
    } while ([DateTime]::UtcNow -lt $deadline)
    throw 'Timed out waiting for LSCode to close.'
}

function Stop-Candidate {
    if ($journal.candidatePid -gt 0) {
        $process = Get-Process -Id $journal.candidatePid -ErrorAction SilentlyContinue
        if (!$process -or $process.HasExited -or $process.Path -ne $exePath -or
            $process.StartTime.ToUniversalTime().Ticks -ne [long]$journal.candidateStarted) { return }
    } elseif ($journal.phase -eq 'launching') {
        # Recover if the helper stopped between creating the process and recording its identity.
        $instances = Get-CimInstance Win32_Process -Filter "Name = '$exeName'"
        $candidate = @($instances | Where-Object {
            $_.ExecutablePath -eq $exePath -and
            ($_.CommandLine -and $_.CommandLine.EndsWith('--update-ready "' + $journal.markerPath + '"', [StringComparison]::Ordinal))
        })
        if ($candidate.Count -ne 1) { return }
        $process = Get-Process -Id $candidate[0].ProcessId -ErrorAction SilentlyContinue
        if (!$process -or $process.HasExited -or $process.Path -ne $exePath -or
            [Math]::Abs(($process.StartTime - $candidate[0].CreationDate).TotalMilliseconds) -gt 10) { return }
    } else { return }
    # Open the handle before acting on the verified process identity.
    try {
        $null = $process.Handle
        if (!$process.HasExited) { $process.Kill() }
    } catch [InvalidOperationException] {
        if (!$process.HasExited) { throw }
    }
    if (!$process.WaitForExit(5000)) { throw 'The update candidate did not exit.' }
}

function Get-Digest([string] $Path) {
    $algorithm = [Security.Cryptography.SHA256]::Create()
    try {
        $stream = [IO.File]::OpenRead($Path)
        try { [Convert]::ToBase64String($algorithm.ComputeHash($stream)) }
        finally { $stream.Dispose() }
    } finally { $algorithm.Dispose() }
}

function Copy-Durable([string] $Source, [string] $Destination, [bool] $Overwrite) {
    [IO.File]::Copy($Source, $Destination, $Overwrite)
    $stream = [IO.File]::Open($Destination, 'Open', 'Write', 'Read')
    try { $stream.Flush($true) }
    finally { $stream.Dispose() }
}

function Recover-Transaction {
    if (![IO.File]::Exists($journalPath)) { return }
    Assert-SafePath $journalPath
    $script:journal = Read-Json $journalPath
    if ($journal.installDirectory -ne $install -or
        $journal.phase -notin @('applying', 'launching', 'committed', 'restored') -or
        $journal.markerPath -notmatch ('^' + [Regex]::Escape("$state\") + 'ready-[0-9a-f]{32}\.json$')) {
        throw 'The update journal is invalid for this installation.'
    }
    if ($journal.phase -in @('applying', 'launching')) {
        Stop-Candidate
        Wait-ForExit 0
        for ($i = $journal.touched - 1; $i -ge 0; --$i) {
            $entry = $journal.entries[$i]
            $relative = Relative-File $entry.path
            $destination = Join-Path $install $relative
            Assert-SafePath $destination
            if ($entry.existed) {
                $saved = Join-Path $backup $relative
                Assert-SafePath $saved
                if (![IO.File]::Exists($destination) -or
                    (Get-Digest $destination) -cne (Get-Digest $saved)) {
                    Copy-Durable $saved $destination $true
                }
            } else { [IO.File]::Delete($destination) }
        }
        $journal.phase = 'restored'
        Write-Journal
    }
    Clear-Transaction
}

function Clear-Transaction {
    Assert-SafePath $backup -Directory
    if ([IO.Directory]::Exists($backup)) { [IO.Directory]::Delete($backup, $true) }
    Assert-SafePath $journal.markerPath
    [IO.File]::Delete($journal.markerPath)
    [IO.File]::Delete($journalPath)
}

function File-Sha256([string] $Path) {
    $sha = [Security.Cryptography.SHA256]::Create()
    try {
        $stream = [IO.File]::OpenRead($Path)
        try { [BitConverter]::ToString($sha.ComputeHash($stream)) }
        finally { $stream.Dispose() }
    } finally { $sha.Dispose() }
}

function Invoke-Portable {
    Assert-SafePath $prepared -Directory
    $before = Read-Manifest $install
    $after = Read-Manifest $prepared
    if ($after.Version -ne (Get-PackageVersion $request)) { throw 'Prepared package version differs from the request.' }
    if ($after.Version -le $before.Version) { throw 'The installed portable version is already current or newer.' }

    $paths = [Collections.Generic.HashSet[string]]::new($after.Files, [StringComparer]::OrdinalIgnoreCase)
    $paths.UnionWith($before.Files)
    $settings = Join-Path $install $configName
    $template = Join-Path $prepared $configName
    Assert-SafePath $settings
    Assert-SafePath $template
    $seedSettings = ![IO.File]::Exists($settings) -and [IO.File]::Exists($template)
    if ($seedSettings) { $null = $paths.Add($configName) }
    $entries = @(
        foreach ($relative in $paths) {
            $destination = Join-Path $install $relative
            Assert-SafePath $destination
            $exists = [IO.File]::Exists($destination)
            $replace = $after.Files.Contains($relative) -or $relative -eq $configName
            if ($replace) {
                $source = Join-Path $prepared $relative
                Assert-SafePath $source
                if (![IO.File]::Exists($source)) { throw "Prepared package is missing: $relative" }
            }
            if ($exists -and !$before.Files.Contains($relative)) {
                # An overlaid portable build can leave a versioned .NET DAC from another runtime.
                # Keep the existing file unchanged when it already contains the exact package bytes.
                if ($after.Files.Contains($relative) -and
                    $relative -match '^mscordaccore_amd64_amd64_[0-9]+(?:\.[0-9]+){3}\.dll$' -and
                    (File-Sha256 $destination) -ceq (File-Sha256 $source)) { continue }
                throw "Unmanaged destination already exists: $relative"
            }
            if ($exists) { [IO.File]::Open($destination, 'Open', 'ReadWrite', 'None').Dispose() }
            @{ path = $relative; existed = $exists; replace = $replace }
        }
    )
    Assert-SafePath $backup -Directory
    if ([IO.Directory]::Exists($backup)) { [IO.Directory]::Delete($backup, $true) }
    foreach ($entry in $entries) {
        if (!$entry.existed) { continue }
        $saved = Join-Path $backup $entry.path
        $null = [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($saved))
        Copy-Durable (Join-Path $install $entry.path) $saved $false
    }
    $script:journal = @{
        installDirectory = $install
        phase = 'applying'
        markerPath = Join-Path $state ('ready-' + [Guid]::NewGuid().ToString('N') + '.json')
        candidatePid = 0
        candidateStarted = '0'
        entries = $entries
        touched = 0
    }
    Write-Journal
    for ($i = 0; $i -lt $entries.Count; ++$i) {
        $entry = $entries[$i]
        $destination = Join-Path $install $entry.path
        Assert-SafePath $destination
        if (!$entry.existed -and [IO.File]::Exists($destination)) { throw "New destination collision: $destination" }
        $journal.touched = $i + 1
        Write-Journal
        if ($entry.replace) {
            $null = [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($destination))
            Copy-Durable (Join-Path $prepared $entry.path) $destination $entry.existed
        } else { [IO.File]::Delete($destination) }
    }

    $journal.phase = 'launching'
    Write-Journal
    $candidate = Start-Process -FilePath $exePath -WorkingDirectory $install -ArgumentList ('--update-ready "{0}"' -f $journal.markerPath) -PassThru
    try {
        $journal.candidatePid = $candidate.Id
        $journal.candidateStarted = [string]$candidate.StartTime.ToUniversalTime().Ticks
        Write-Journal
        $deadline = [DateTime]::UtcNow.AddSeconds($timeout)
        do {
            if ($candidate.HasExited) { throw 'The updated application exited during startup.' }
            if ([IO.File]::Exists($journal.markerPath)) {
                Assert-SafePath $journal.markerPath
                $ready = Read-Json $journal.markerPath
                if ($ready.pid -ne $candidate.Id -or $candidate.HasExited) {
                    throw 'The update readiness marker does not identify the running candidate.'
                }
                $journal.phase = 'committed'
                Write-Journal
                Clear-Transaction
                return
            }
            Start-Sleep -Milliseconds 75
        } while ([DateTime]::UtcNow -lt $deadline)
        throw 'Timed out waiting for the updated application to become ready.'
    } finally { $candidate.Dispose() }
}

function Write-StateFile([string] $Path, [string] $Content) {
    Assert-SafePath $Path
    $temporary = "$Path.tmp"
    Assert-SafePath $temporary
    $bytes = [Text.UTF8Encoding]::new($false).GetBytes($Content)
    $stream = [IO.File]::Open($temporary, 'Create', 'Write', 'None')
    try { $stream.Write($bytes, 0, $bytes.Length); $stream.Flush($true) }
    finally { $stream.Dispose() }
    if ([IO.File]::Exists($Path)) { [IO.File]::Replace($temporary, $Path, [NullString]::Value) }
    else { [IO.File]::Move($temporary, $Path) }
}

function Get-ApplicationToken {
    $work = [IO.Path]::GetDirectoryName($requestFile)
    $token = [IO.Path]::GetFileName($work)
    if ([IO.Path]::GetDirectoryName($work) -ne $state -or $token -notmatch '^[0-9a-f]{32}$' -or
        [IO.Path]::GetFileName($requestFile) -ne 'request.json' -or
        (Join-Path $work 'Update-LSCode.ps1') -ne $PSCommandPath) {
        throw 'Invalid application update workspace.'
    }
    Assert-SafePath $requestFile
    Assert-SafePath $PSCommandPath
    $token
}

function Set-RecoveryCommand([string] $Token) {
    $command = @"
@echo off
setlocal DisableDelayedExpansion
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -File "%~dp0$Token\Update-LSCode.ps1" -Recover -KeepRecoveryCommand -RequestPath "%~dp0$Token\request.json"
if errorlevel 1 (
    echo LSCode recovery could not finish. Read the message above before retrying.
    pause
    exit /b 1
)
echo LSCode recovery finished. Open LSCode from its usual location.
pause
(goto) 2>nul & del "%~f0"
"@
    Write-StateFile $recoveryPath (($command -replace '\r?\n', "`r`n") + "`r`n")
}

function Test-InstallerUpdate {
    $currentVersion = Get-ExecutableVersion $exePath
    $offeredVersion = Get-PackageVersion $request
    if ($offeredVersion -le $currentVersion) { throw 'The installed version is already current or newer.' }
    if ($offeredVersion.Revision -gt 0 -and (Get-ExecutableVersion $prepared) -ne $offeredVersion) {
        throw 'Installer version differs from the request.'
    }
    [IO.File]::Open($exePath, 'Open', 'ReadWrite', 'None').Dispose()
    if ([IO.File]::Exists((Join-Path $install $manifestName))) {
        $manifest = Read-Manifest $install
        foreach ($relative in $manifest.Files) {
            $file = Join-Path $install $relative
            Assert-SafePath $file
            if ([IO.File]::Exists($file)) { [IO.File]::Open($file, 'Open', 'ReadWrite', 'None').Dispose() }
        }
    }
}

function Clear-ApplicationRecovery {
    if (!$production) { return }
    try {
        if (!$KeepRecoveryCommand) {
            Assert-SafePath $recoveryPath
            [IO.File]::Delete($recoveryPath)
        }
        # Keep the small request and copied helper available if Windows holds this workspace open.
        if ($prepared -and [IO.Path]::GetDirectoryName($prepared) -eq [IO.Path]::GetDirectoryName($requestFile)) {
            if ($request.mode -eq 'portable' -and [IO.Path]::GetFileName($prepared) -eq 'payload') {
                Assert-SafePath $prepared -Directory
                if ([IO.Directory]::Exists($prepared)) { [IO.Directory]::Delete($prepared, $true) }
            } elseif ($request.mode -eq 'inno' -and !$Recover) {
                Assert-SafePath $prepared
                [IO.File]::Delete($prepared)
            }
        }
    } catch { [Console]::Error.WriteLine($_.ToString()) }
}

$mutex = $null
$locked = $false
$production = $false
$innoStarted = $false
$prepared = $null
$errorPath = $null
$applicationToken = $null
try {
    $requestFile = Full-Path $RequestPath
    $request = Read-Json $requestFile
    $production = ($request.PSObject.Properties['applicationLaunched'] -and $request.applicationLaunched -is [bool] -and $request.applicationLaunched)
    $install = Full-Path $request.installDirectory
    $state = Full-Path $request.stateDirectory
    $timeout = [int]$request.timeoutSeconds
    if ($timeout -lt 1 -or $timeout -gt 600) { throw 'Invalid update timeout.' }
    $exePath = Join-Path $install $exeName
    Disjoint $install $state
    Assert-SafePath $state -Directory
    $sha = [Security.Cryptography.SHA256]::Create()
    try { $key = [BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($install.ToUpperInvariant()))).Replace('-', '').ToLowerInvariant() }
    finally { $sha.Dispose() }
    $mutex = [Threading.Mutex]::new($false, "Global\LSCode.Update.$key")
    try { $locked = $mutex.WaitOne(0) }
    catch [Threading.AbandonedMutexException] { $locked = $true }
    if (!$locked) { throw 'An update is already running for this installation.' }

    $null = [IO.Directory]::CreateDirectory($state)
    $journalPath = Join-Path $state 'update-journal.json'
    $backup = Join-Path $state 'update-backup'
    $recoveryPath = Join-Path $state 'Recover-LSCode.cmd'
    $errorPath = Join-Path $state 'update-error.txt'
    Assert-SafePath $journalPath
    if ($production) { $applicationToken = Get-ApplicationToken }
    if ($production -and !$Recover) {
        Set-RecoveryCommand $applicationToken
        Assert-SafePath $errorPath
        [IO.File]::Delete($errorPath)
    }
    Assert-SafePath $install -Directory
    if ($production -and $Recover -and $request.mode -eq 'inno' -and ![IO.File]::Exists($journalPath)) {
        throw "Inno Setup has no rollback journal. Re-run the verified installer with this installation directory: $install"
    }
    Recover-Transaction
    if (!$Recover) {
        $prepared = Full-Path $request.preparedPath
        Disjoint $install $prepared
        Disjoint $backup $prepared
        Disjoint $journalPath $prepared
        if ($request.mode -notin @('inno', 'portable')) { throw 'Unknown update package mode.' }
        Assert-SafePath $exePath
        Wait-ForExit ([int]$request.appPid)
        if ($request.mode -eq 'inno') {
            Assert-SafePath $prepared
            if ([IO.Path]::GetExtension($prepared) -ne '.exe') { throw 'Invalid Inno Setup executable.' }
            Test-InstallerUpdate
            $setup = Start-Process -FilePath $prepared -WorkingDirectory $state -PassThru -ArgumentList (
                '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /NOCLOSEAPPLICATIONS /NORESTARTAPPLICATIONS /DIR="{0}"' -f $install)
            try {
                $innoStarted = $true
                $null = $setup.Handle
                $setup.WaitForExit()
                if ($setup.ExitCode -ne 0) { throw "Inno Setup failed ($($setup.ExitCode))." }
            } finally { $setup.Dispose() }
            Assert-SafePath $exePath
            $expectedVersion = Get-PackageVersion $request
            if ($expectedVersion.Revision -gt 0 -and (Get-ExecutableVersion $exePath) -ne $expectedVersion) {
                throw 'Installed version differs from the verified package.'
            }
            Clear-ApplicationRecovery
            $mutex.ReleaseMutex()
            $locked = $false
            try { Start-Process -FilePath $exePath -WorkingDirectory $install }
            catch {
                if ($production) {
                    try { $locked = $mutex.WaitOne(0) }
                    catch [Threading.AbandonedMutexException] { $locked = $true }
                }
                throw
            }
        } else {
            try { Invoke-Portable }
            catch {
                $updateError = $_
                Recover-Transaction
                throw $updateError
            }
            Clear-ApplicationRecovery
        }
    } elseif ($production) {
        $prepared = Full-Path $request.preparedPath
        Clear-ApplicationRecovery
    }
} catch {
    $failure = $_.ToString()
    [Console]::Error.WriteLine($failure)
    if ($production -and $locked -and $errorPath) {
        try {
            $requiresRecovery = [IO.File]::Exists($journalPath)
            if ($requiresRecovery -or $innoStarted) { $failure += "`r`nRecovery instructions: $recoveryPath" }
            Write-StateFile $errorPath $failure
            if (!$requiresRecovery -and !$Recover -and !$innoStarted -and $applicationToken) {
                Clear-ApplicationRecovery
            }
            if (!$requiresRecovery -and !$Recover -and !$innoStarted -and [int]$request.appPid -gt 0 -and
                !(Get-Process -Id $request.appPid -ErrorAction SilentlyContinue) -and @(Get-InstalledProcess).Count -eq 0) {
                Assert-SafePath $exePath
                if ([IO.File]::Exists($exePath)) {
                    $mutex.ReleaseMutex()
                    $locked = $false
                    Start-Process -FilePath $exePath -WorkingDirectory $install
                }
            }
        } catch { [Console]::Error.WriteLine($_.ToString()) }
    }
    exit 1
} finally {
    if ($locked) { $mutex.ReleaseMutex() }
    if ($mutex) { $mutex.Dispose() }
}
