param(
    [Parameter(Mandatory)][string]$PublishDirectory,
    [Parameter(Mandatory)][string]$PackageDirectory,
    [Parameter(Mandatory)][ValidatePattern('^\d+\.\d+\.\d+$')][string]$Version,
    [ValidateRange(1,65534)][int]$BuildNumber=1,
    [string]$InnoCompiler,
    [string]$WebView2Bootstrapper
)
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/LSCodeReleasePayload.ps1"

$publishRoot = (Resolve-Path -LiteralPath $PublishDirectory).Path
$outputRoot = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($PackageDirectory)
$relativeOutput = [IO.Path]::GetRelativePath($publishRoot, $outputRoot)
if ($relativeOutput -eq '.' -or (![IO.Path]::IsPathRooted($relativeOutput) -and $relativeOutput -notmatch '^\.\.(\\|$)')) {
    throw 'The package output must be outside the publish directory.'
}
if (Test-Path -LiteralPath $outputRoot) { throw 'The package output must be a new directory.' }
Assert-ReleaseTemplate "$PSScriptRoot/../src/LSCode.Desktop/appsettings.json" (Join-Path $publishRoot 'appsettings.json')
$manifest = Get-Content -LiteralPath (Join-Path $publishRoot 'lscode-portable.json') -Raw | ConvertFrom-Json
$actualFiles = @(Get-PayloadFiles $publishRoot | Where-Object { $_ -ne 'appsettings.json' })
if ($manifest.version -cne $Version -or $manifest.buildNumber -ne $BuildNumber -or 'LSCode.WebView.exe' -notin $actualFiles -or
    $null -ne (Compare-Object @($manifest.files | Sort-Object) @($actualFiles | Sort-Object) -CaseSensitive) -or
    $null -ne ($actualFiles | Where-Object { $_ -match '(^|/)(appsettings[^/]*\.json|lscode-installed\.marker)$' })) {
    throw 'The published payload does not match the release manifest.'
}
$exeVersion = [Diagnostics.FileVersionInfo]::GetVersionInfo((Join-Path $publishRoot 'LSCode.WebView.exe'))
$commit = git -C "$PSScriptRoot/.." rev-parse HEAD
if ($LASTEXITCODE -ne 0 -or $exeVersion.ProductVersion -cne "$Version+$commit" -or $exeVersion.FilePrivatePart -ne $BuildNumber) {
    throw 'The published executable is missing the expected product version and source commit.'
}

if (!$InnoCompiler) {
    $InnoCompiler = Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6/ISCC.exe'
}
$InnoCompiler = (Resolve-Path -LiteralPath $InnoCompiler).Path
if (!$WebView2Bootstrapper) {
    $WebView2Bootstrapper = Join-Path $PSScriptRoot '../artifacts/installer-tools/MicrosoftEdgeWebview2Setup.exe'
    if (!(Test-Path -LiteralPath $WebView2Bootstrapper)) {
        $null = New-Item -ItemType Directory -Path (Split-Path -Parent $WebView2Bootstrapper) -Force
        Invoke-WebRequest -Uri 'https://go.microsoft.com/fwlink/p/?LinkId=2124703' -OutFile $WebView2Bootstrapper
    }
}
$WebView2Bootstrapper = (Resolve-Path -LiteralPath $WebView2Bootstrapper).Path
$signature = Get-AuthenticodeSignature -LiteralPath $WebView2Bootstrapper
if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch '(?:^|, )CN=Microsoft Corporation(?:,|$)') {
    throw 'The WebView2 bootstrapper must have a valid Microsoft signature.'
}

$null = New-Item -ItemType Directory -Path $outputRoot
$zip = Join-Path $outputRoot "LSCode-WebView-$Version-win-x64.zip"
[IO.Compression.ZipFile]::CreateFromDirectory($publishRoot, $zip)
& $InnoCompiler "/DPublishDir=$publishRoot" "/DReleaseDir=$outputRoot" "/DAppVersion=$Version" "/DAppBuildNumber=$BuildNumber" "/DWebView2Bootstrapper=$WebView2Bootstrapper" "$PSScriptRoot/LSCode.WebView.iss"
$setup = Join-Path $outputRoot "LSCode-WebView-Setup-$Version-win-x64.exe"
if ($LASTEXITCODE -ne 0 -or !(Test-Path -LiteralPath $setup -PathType Leaf)) { throw 'Inno Setup compilation failed.' }
$setupVersion = [Diagnostics.FileVersionInfo]::GetVersionInfo($setup)
if ($setupVersion.ProductVersion.Trim() -cne $Version -or $setupVersion.FilePrivatePart -ne $BuildNumber) {
    throw 'The setup executable does not have the expected product version.'
}
@{
    version = $Version
    buildNumber = $BuildNumber
    commit = $commit
    assets = @(foreach ($path in @($zip, $setup)) {
        $file = Get-Item -LiteralPath $path
        @{
            name = $file.Name
            size = $file.Length
            sha256 = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant()
        }
    })
} | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath (Join-Path $outputRoot 'lscode-release.json') -Encoding utf8NoBOM
