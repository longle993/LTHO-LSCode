param(
    [Parameter(Mandatory)][ValidatePattern('^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$')][string]$Version,
    [Parameter(Mandatory)][ValidatePattern('^[0-9a-f]{40}$')][string]$Commit,
    [Parameter(Mandatory)][string]$PackageDirectory
)
$ErrorActionPreference = 'Stop'
$repo = 'longle993/LTHO-LSCode'
$apiRoot = "repos/$repo"
$tag = "v$Version"

function Invoke-GitHubApi([string]$Method, [string]$Route, [string[]]$Options = @()) {
    $result = & gh api --method $Method $Route @Options
    if ($LASTEXITCODE -ne 0) { throw "GitHub request failed: $Method $Route" }
    if ($result) { $result | ConvertFrom-Json -NoEnumerate }
}

function Get-GitHubPages([string]$Route) {
    foreach ($page in (Invoke-GitHubApi GET $Route @('--paginate', '--slurp'))) {
        foreach ($entry in $page) { $entry }
    }
}

function Test-ObsoleteRelease($Releases) {
    foreach ($entry in $Releases) {
        if (!$entry.draft -and !$entry.prerelease -and $entry.tag_name -match '^v(?<number>\d+\.\d+\.\d+)$') {
            $number = [version]::new(0, 0, 0)
            if ([version]::TryParse($Matches.number, [ref]$number) -and $number -ge [version]$Version) {
                return $true
            }
        }
    }
    return $false
}

$head = git -C "$PSScriptRoot/.." rev-parse HEAD
if ($LASTEXITCODE -ne 0 -or $head -cne $Commit) { throw 'The release commit does not match the checkout.' }

$packages = @(
    "LSCode-WebView-$Version-win-x64.zip"
    "LSCode-WebView-Setup-$Version-win-x64.exe"
)
$manifestPath = Join-Path $PackageDirectory 'lscode-release.json'
$manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json -AsHashtable -NoEnumerate
if ($manifest -isnot [System.Collections.IDictionary] -or
    $manifest['version'] -isnot [string] -or $manifest['commit'] -isnot [string] -or
    $manifest['version'] -cne $Version -or $manifest['commit'] -cne $Commit -or
    ($manifest['buildNumber'] -isnot [int] -and $manifest['buildNumber'] -isnot [long]) -or
    $manifest['buildNumber'] -lt 1 -or $manifest['buildNumber'] -gt 65534 -or
    $manifest['assets'] -isnot [array] -or $manifest['assets'].Count -ne $packages.Count) {
    throw 'The release manifest does not match the expected version, commit and asset count.'
}
$label = "LSCode build $($manifest['buildNumber'])"
$assets = @{}
foreach ($name in $packages) {
    $entries = @($manifest['assets'] | Where-Object {
        $_ -is [System.Collections.IDictionary] -and $_['name'] -is [string] -and $_['name'] -ceq $name
    })
    if ($entries.Count -ne 1) { throw "The release manifest must contain exactly one entry for $name." }
    $entry = $entries[0]
    $file = Get-Item -LiteralPath (Join-Path $PackageDirectory $name)
    if ($file.PSIsContainer -or $file.Length -eq 0) { throw "Invalid package file: $name" }
    $sha256 = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    if (($entry['size'] -isnot [int] -and $entry['size'] -isnot [long]) -or $entry['size'] -ne $file.Length -or
        $entry['sha256'] -isnot [string] -or $entry['sha256'] -cne $sha256) {
        throw "The release manifest size or SHA-256 does not match $name."
    }
    $assets[$name] = @{
        path = $file.FullName
        size = $file.Length
        digest = "sha256:$sha256"
        uploaded = $false
    }
}

$releases = @(Get-GitHubPages "$apiRoot/releases?per_page=100")
if (Test-ObsoleteRelease $releases) {
    Write-Host "Skipping $tag because an equal or newer release is already public."
    return
}

$drafts = @($releases | Where-Object { $_.draft -and $_.tag_name -ceq $tag })
if ($drafts.Count -gt 1) { throw 'Multiple drafts exist for this release tag.' }
if ($drafts.Count -eq 1) {
    $draft = $drafts[0]
} else {
    $draft = Invoke-GitHubApi POST "$apiRoot/releases" @(
        '-f', "tag_name=$tag", '-f', "target_commitish=$Commit", '-f', "name=LSCode $Version",
        '-f', "body=Built from commit $Commit.", '-F', 'draft=true', '-F', 'prerelease=false', '-f', 'make_latest=false'
    )
}
if (!$draft.draft -or $draft.prerelease -or !$draft.id -or $draft.tag_name -cne $tag -or $draft.target_commitish -cne $Commit) {
    throw 'GitHub draft does not match this release and commit.'
}

$draftRoute = "$apiRoot/releases/$($draft.id)"
$assetRoute = "$draftRoute/assets?per_page=100"
foreach ($asset in @(Get-GitHubPages $assetRoute)) {
    if ($asset.name -cnotin $packages) { throw 'The draft has an unexpected asset.' }
    # A prior attempt may have uploaded a partial asset. Only replace files on this private draft.
    $expected = $assets[$asset.name]
    if ($asset.state -eq 'uploaded' -and $asset.size -eq $expected.size -and $asset.digest -ceq $expected.digest -and $asset.label -ceq $label) {
        $expected.uploaded = $true
    } else {
        Invoke-GitHubApi DELETE "$apiRoot/releases/assets/$($asset.id)" | Out-Null
    }
}
foreach ($name in $packages) {
    $expected = $assets[$name]
    if (!$expected.uploaded) {
        Invoke-GitHubApi POST "https://uploads.github.com/$draftRoute/assets?name=$name&label=$([uri]::EscapeDataString($label))" @(
            '--input', $expected.path, '-H', 'Content-Type: application/octet-stream'
        ) | Out-Null
    }
}

$uploaded = @(Get-GitHubPages $assetRoute)
if ($uploaded.Count -ne $packages.Count) { throw 'GitHub did not return both packages.' }
foreach ($name in $packages) {
    $expected = $assets[$name]
    $matchesForName = @($uploaded | Where-Object { $_.name -ceq $name })
    if ($matchesForName.Count -ne 1 -or $matchesForName[0].state -ne 'uploaded' -or
        $matchesForName[0].size -ne $expected.size -or $matchesForName[0].digest -cne $expected.digest -or
        $matchesForName[0].label -cne $label) {
        throw "GitHub failed package SHA-256 or build label verification for $name."
    }
}

$tagRef = "refs/tags/$tag"
$refs = @(foreach ($candidate in (Invoke-GitHubApi GET "$apiRoot/git/matching-refs/tags/$tag")) {
    if ($candidate.ref -ceq $tagRef) { $candidate }
})
if ($refs.Count -eq 0) {
    $ref = Invoke-GitHubApi POST "$apiRoot/git/refs" @('-f', "ref=$tagRef", '-f', "sha=$Commit")
} else {
    $ref = $refs[0]
}
if ($ref.ref -cne $tagRef -or $ref.object.type -cne 'commit' -or $ref.object.sha -cne $Commit) {
    throw 'The GitHub tag does not point to the built commit.'
}

$published = Invoke-GitHubApi PATCH $draftRoute @('-F', 'draft=false', '-f', 'make_latest=true')
Write-Host "Published $($published.html_url)"
