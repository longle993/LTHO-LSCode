param(
    [switch]$Test,
    [switch]$Smoke,
    [switch]$Publish,
    [switch]$SqlIntegration,
    [string]$PublishDirectory='artifacts/publish-webview',
    [ValidatePattern('^\d+\.\d+\.\d+$')][string]$Version='1.1.0',
    [ValidateRange(1,65534)][int]$BuildNumber=1,
    [switch]$Package,
    [string]$PackageDirectory='artifacts/release',
    [string]$InnoCompiler,
    [string]$WebView2Bootstrapper
)
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
. "$PSScriptRoot/scripts/LSCodeReleasePayload.ps1"
$commit = git rev-parse HEAD
if ($LASTEXITCODE -ne 0) { throw 'Cannot determine the source commit.' }
$versionProperties = @("-p:Version=$Version", "-p:AssemblyVersion=$Version.$BuildNumber", "-p:FileVersion=$Version.$BuildNumber",
    "-p:InformationalVersion=$Version+$commit", '-p:IncludeSourceRevisionInInformationalVersion=false')
if ($Package) {
    if (!$Publish) { throw '-Package requires -Publish.' }
    Assert-ReleaseTemplate "$PSScriptRoot/src/LSCode.Desktop/appsettings.json"
}
$env:DOTNET_CLI_HOME=Join-Path $PSScriptRoot 'artifacts/dotnet-home'
$env:NUGET_PACKAGES=Join-Path $PSScriptRoot 'artifacts/packages'
$env:DOTNET_CLI_TELEMETRY_OPTOUT='1'
Push-Location src/LSCode.Web
try {
    npm ci --no-fund
    if($LASTEXITCODE -ne 0){throw 'Frontend restore failed.'}
    npm run build
    if($LASTEXITCODE -ne 0){throw 'Frontend build failed.'}
} finally {Pop-Location}
if (!$Publish -or $Smoke) {
    dotnet build src/LSCode.Desktop/LSCode.Desktop.csproj -c Release -m:1 -p:UseSharedCompilation=false @versionProperties
    if($LASTEXITCODE -ne 0){throw 'Desktop build failed.'}
} elseif ($Test -or $SqlIntegration) {
    dotnet msbuild src/LSCode.Desktop/LSCode.Desktop.csproj -t:BuildTraceHost -p:Configuration=Release
    if($LASTEXITCODE -ne 0){throw 'TraceHost build failed.'}
}
if($Test){
    dotnet run --project tests/LSCode.WebView.Tests/LSCode.WebView.Tests.csproj -c Release
    if($LASTEXITCODE -ne 0){throw 'WebView application checks failed.'}
    dotnet run --project tests/LSCode.Tests/LSCode.Tests.csproj -c Release
    if($LASTEXITCODE -ne 0){throw 'Existing Core checks failed.'}
}
if($SqlIntegration){
    dotnet run --project tests/LSCode.WebView.Tests/LSCode.WebView.Tests.csproj -c Release -- --sql --profiler
    if($LASTEXITCODE -ne 0){throw 'Local SQL/Profiler integration failed.'}
}
if($Smoke){
    $previousData=$env:LSCODE_DATA_HOME
    try {
        $env:LSCODE_DATA_HOME=Join-Path $PSScriptRoot ('artifacts/webview-smoke-'+[guid]::NewGuid().ToString('N'))
        $fixture=Join-Path $env:LSCODE_DATA_HOME 'workspace'
        New-Item -ItemType Directory -Force -Path $fixture | Out-Null
        New-Item -ItemType File -Path (Join-Path $env:LSCODE_DATA_HOME 'webview-smoke.marker') | Out-Null
        [IO.File]::WriteAllText((Join-Path $fixture 'fixture.xml'),'<root>Fixture</root>',[Text.UnicodeEncoding]::new($false,$true,$true))
        @{Theme='Dark';Workspace=$fixture} | ConvertTo-Json | Set-Content -Encoding utf8 -LiteralPath (Join-Path $env:LSCODE_DATA_HOME 'settings.json')
        $app=Join-Path $PSScriptRoot 'src/LSCode.Desktop/bin/Release/net10.0-windows/LSCode.WebView.exe'
        $process=Start-Process -FilePath $app -ArgumentList '--smoke' -WindowStyle Hidden -PassThru
        if(-not $process.WaitForExit(60000)){ $process.Kill();throw 'WebView smoke timed out.' }
        $report=Join-Path $env:LSCODE_DATA_HOME 'webview-smoke.json'
        if(-not(Test-Path -LiteralPath $report)){throw 'WebView smoke did not produce a report.'}
        $result=Get-Content -Raw -Encoding utf8 -LiteralPath $report | ConvertFrom-Json
        if($result -is [string]){$result=$result | ConvertFrom-Json}
        if(-not $result.passed){throw ('WebView smoke failed: '+($result | ConvertTo-Json -Compress))}
        Write-Output ($result | ConvertTo-Json)
        $qaDirectory=Join-Path $PSScriptRoot 'artifacts/webview-ui'
        New-Item -ItemType Directory -Force -Path $qaDirectory | Out-Null
        Copy-Item -LiteralPath (Join-Path $env:LSCODE_DATA_HOME 'webview.png') -Destination (Join-Path $qaDirectory 'native-webview.png') -Force
        Write-Output "Native screenshot: $env:LSCODE_DATA_HOME/webview.png"
    } finally {$env:LSCODE_DATA_HOME=$previousData}
}
if($Publish){
    $PublishDirectory = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($PublishDirectory)
    $payload = Join-Path $PSScriptRoot ("artifacts/publish-work/" + [guid]::NewGuid())
    if ($Package -and (Test-Path -LiteralPath $PublishDirectory)) { throw 'Release publish output must be a new directory.' }
    try {
        dotnet publish src/LSCode.Desktop/LSCode.Desktop.csproj -c Release -r win-x64 --self-contained true -m:1 -o $payload @versionProperties
        if($LASTEXITCODE -ne 0){throw 'WebView publish failed.'}
        New-PortableManifest $payload $Version $BuildNumber
        if ($Package) {
            $null = New-Item -ItemType Directory -Force -Path (Split-Path -Parent $PublishDirectory)
            Move-Item -LiteralPath $payload -Destination $PublishDirectory
            & "$PSScriptRoot/scripts/New-LSCodeReleasePackage.ps1" -PublishDirectory $PublishDirectory -PackageDirectory $PackageDirectory -Version $Version -BuildNumber $BuildNumber -InnoCompiler $InnoCompiler -WebView2Bootstrapper $WebView2Bootstrapper
        } else {
            $null = New-Item -ItemType Directory -Force -Path $PublishDirectory
            $keepConfig = Test-Path -LiteralPath (Join-Path $PublishDirectory 'appsettings.json')
            Get-ChildItem -LiteralPath $payload -Force | ForEach-Object {
                if (!$keepConfig -or $_.Name -ne 'appsettings.json') {
                    Copy-Item -LiteralPath $_.FullName -Destination $PublishDirectory -Recurse -Force
                }
            }
        }
    } finally {
        if (Test-Path -LiteralPath $payload) {
            # This is the GUID directory allocated above within the workspace.
            $resolvedPayload = (Resolve-Path -LiteralPath $payload).Path
            $workRoot = (Resolve-Path -LiteralPath "$PSScriptRoot/artifacts/publish-work").Path
            if ([IO.Path]::GetDirectoryName($resolvedPayload) -eq $workRoot) {
                Remove-Item -LiteralPath $resolvedPayload -Recurse -Force
            }
        }
    }
    Write-Output "Ready: $PublishDirectory/LSCode.WebView.exe"
}
