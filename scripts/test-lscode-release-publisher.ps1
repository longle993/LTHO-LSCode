[CmdletBinding()]
param()

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$publisher = Join-Path $PSScriptRoot 'Publish-LSCodeRelease.ps1'
$fixtureCommit = git -C "$PSScriptRoot/.." rev-parse HEAD
if ($LASTEXITCODE -ne 0) { throw 'No fixture commit is available.' }
$fixtureVersion = '1.1.500'
$fixtureRepo = 'repos/longle993/LTHO-LSCode'
$portable = "LSCode-WebView-$fixtureVersion-win-x64.zip"
$setup = "LSCode-WebView-Setup-$fixtureVersion-win-x64.exe"
$work = [IO.Directory]::CreateTempSubdirectory('lscode-publisher-').FullName
$fixtureCalls = [Collections.Generic.List[object]]::new()
$fixtureAssets = [Collections.Generic.List[object]]::new()
$fixtureDraft = @{
    draft = $true; prerelease = $false; id = 41; tag_name = "v$fixtureVersion"
    target_commitish = $fixtureCommit
}
$fixtureMode = ''

# This command shadows GitHub CLI for the entire test. Unexpected endpoints fail closed.
function gh {
    $global:LASTEXITCODE = 0
    if ($args[0] -cne 'api' -or $args[1] -cne '--method') { throw 'Unexpected GitHub CLI call.' }
    $method = $args[2]
    $route = $args[3]
    $fixtureCalls.Add(@{ method = $method; route = $route; arguments = $args })
    switch -CaseSensitive ("$method $route") {
        "GET $fixtureRepo/releases?per_page=100" {
            $rows = @()
            if ($fixtureMode -eq 'newer') { $rows += @{ draft = $false; prerelease = $false; tag_name = 'v1.1.501' } }
            if ($fixtureMode -eq 'resume') { $rows += $fixtureDraft }
            return ConvertTo-Json -InputObject (,$rows) -Compress -Depth 6
        }
        "POST $fixtureRepo/releases" {
            if ('draft=true' -cnotin $args -or 'make_latest=false' -cnotin $args) { throw 'A new release must start as a non-latest draft.' }
            return ConvertTo-Json -InputObject $fixtureDraft -Compress
        }
        "GET $fixtureRepo/releases/41/assets?per_page=100" {
            return ConvertTo-Json -InputObject (,@($fixtureAssets.ToArray())) -Compress -Depth 6
        }
        "GET $fixtureRepo/git/matching-refs/tags/v$fixtureVersion" {
            if ($fixtureMode -eq 'wrong-tag') {
                return ConvertTo-Json -InputObject @(@{
                    ref = "refs/tags/v$fixtureVersion"; object = @{ type = 'commit'; sha = '0' * 40 }
                }) -Compress -Depth 6
            }
            return '[]'
        }
        "POST $fixtureRepo/git/refs" {
            if ("sha=$fixtureCommit" -cnotin $args) { throw 'The release tag must identify the checked-out commit.' }
            return ConvertTo-Json -InputObject @{
                ref = "refs/tags/v$fixtureVersion"; object = @{ type = 'commit'; sha = $fixtureCommit }
            } -Compress -Depth 6
        }
        "PATCH $fixtureRepo/releases/41" {
            if ('draft=false' -cnotin $args -or 'make_latest=true' -cnotin $args) { throw 'Release must publish and set latest together.' }
            if ($fixtureAssets.Count -ne 2) { throw 'Attempt to publish an incomplete release.' }
            return '{"html_url":"https://example.test/verified-fixture"}'
        }
    }
    $uploadRoot = "https://uploads.github.com/$fixtureRepo/releases/41/assets?name="
    if ($method -ceq 'POST' -and $route.StartsWith($uploadRoot, [StringComparison]::Ordinal)) {
        $assetName, $label = $route.Substring($uploadRoot.Length) -split '&label=', 2
        if ($assetName -cnotin @($portable, $setup)) { throw 'Unexpected upload name.' }
        if ([uri]::UnescapeDataString($label) -cne 'LSCode build 2') { throw 'The published asset must carry the verified build number.' }
        if ($fixtureMode -eq 'interrupted' -and $assetName -ceq $setup) {
            $global:LASTEXITCODE = 1
            return
        }
        $inputIndex = [Array]::IndexOf($args, '--input')
        $file = Get-Item -LiteralPath $args[$inputIndex + 1]
        $digest = 'sha256:' + (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
        if ($fixtureMode -eq 'wrong-digest') { $digest = 'sha256:' + ('0' * 64) }
        $fixtureAssets.Add(@{ name = $assetName; label = 'LSCode build 2'; state = 'uploaded'; size = $file.Length; digest = $digest })
        return '{}'
    }
    throw "Unexpected fixture API call $method $route"
}

function Run-Case([string]$Mode, [bool]$ShouldPublish, [string]$ExpectedError = '') {
    $script:fixtureMode = $Mode
    $fixtureCalls.Clear()
    $fixtureAssets.Clear()
    if ($Mode -eq 'resume') {
        $file = Get-Item -LiteralPath (Join-Path $work $portable)
        $digest = 'sha256:' + (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
        $fixtureAssets.Add(@{ name = $portable; label = 'LSCode build 2'; state = 'uploaded'; size = $file.Length; digest = $digest })
    }
    $failed = $false
    try { & $publisher -Version $fixtureVersion -Commit $fixtureCommit -PackageDirectory $work }
    catch {
        if (!$ExpectedError -or $_.Exception.Message -notmatch $ExpectedError) { throw }
        $failed = $true
    }
    $updates = @($fixtureCalls | Where-Object method -eq 'PATCH')
    if ([bool]$ExpectedError -ne $failed -or $updates.Count -ne [int]$ShouldPublish) { throw "Wrong publication outcome for $Mode." }
    if ($ShouldPublish -and $fixtureCalls[-1].method -ne 'PATCH') { throw "Release was exposed too early for $Mode." }
    if ($Mode -eq 'newer' -and @($fixtureCalls | Where-Object method -ne 'GET').Count) { throw 'A stale run modified GitHub state.' }
    if ($Mode -eq 'resume' -and @($fixtureCalls | Where-Object { $_.route -like "*assets?name=$portable&*" }).Count) {
        throw 'A valid previously uploaded package was uploaded again.'
    }
    Write-Output "PASS GitHub publisher $Mode"
}

try {
    [IO.File]::WriteAllText((Join-Path $work $portable), 'fixture portable')
    [IO.File]::WriteAllText((Join-Path $work $setup), 'fixture setup')
    $manifestPath = Join-Path $work 'lscode-release.json'
    $manifest = @{
        version = $fixtureVersion
        buildNumber = 2
        commit = $fixtureCommit
        assets = @(
            foreach ($name in @($portable, $setup)) {
                $file = Get-Item -LiteralPath (Join-Path $work $name)
                @{ name = $name; size = $file.Length; sha256 = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant() }
            }
        )
    }
    $manifest | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $manifestPath -Encoding utf8
    Run-Case healthy $true
    Run-Case resume $true
    Run-Case newer $false
    Run-Case wrong-digest $false 'SHA-256'
    Run-Case wrong-tag $false 'tag does not point'
    Run-Case interrupted $false 'GitHub request failed'
    $manifest.commit = '0' * 40
    $manifest | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $manifestPath -Encoding utf8
    Run-Case wrong-build $false 'manifest|commit'
    if ($fixtureCalls.Count) { throw 'Wrong-build artifacts must be rejected before calling GitHub.' }
    $manifest.commit = $fixtureCommit
    $manifest | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $manifestPath -Encoding utf8
    [IO.File]::WriteAllText((Join-Path $work $setup), 'altered setup!')
    Run-Case changed-payload $false 'manifest|SHA-256'
    if ($fixtureCalls.Count) { throw 'Modified artifacts must be rejected before calling GitHub.' }
} finally {
    [IO.Directory]::Delete($work, $true)
}
