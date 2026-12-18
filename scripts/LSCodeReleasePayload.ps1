function Assert-ReleaseTemplate([string]$TemplatePath, [string]$PublishedPath) {
    $repo = Split-Path -Parent $PSScriptRoot
    $relativePath = 'src/LSCode.Desktop/appsettings.json'
    git -C $repo ls-files --error-unmatch -- $relativePath 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'The appsettings template is not tracked.' }
    git -C $repo diff HEAD --quiet -- $relativePath
    if ($LASTEXITCODE -ne 0) { throw 'The tracked appsettings template has local changes.' }
    git -C $repo diff --cached --quiet -- $relativePath
    if ($LASTEXITCODE -ne 0) { throw 'The tracked appsettings template has staged changes.' }

    $template = Get-Content -LiteralPath $TemplatePath -Raw | ConvertFrom-Json -AsHashtable
    $emptyKeys = @('ConnectStr', 'ConnectStrEncrypted', 'QLYC', 'QLYCEncrypted')
    if ($template.Count -ne 1 -or $template.ConnectionStrings.Count -ne $emptyKeys.Count) {
        throw 'Unexpected appsettings template structure.'
    }
    foreach ($key in $emptyKeys) {
        if ($template.ConnectionStrings[$key] -isnot [string] -or $template.ConnectionStrings[$key] -cne '') {
            throw 'The appsettings template must contain only empty connection strings.'
        }
    }
    if ($PublishedPath -and (Get-FileHash -LiteralPath $TemplatePath).Hash -ne (Get-FileHash -LiteralPath $PublishedPath).Hash) {
        throw 'The published appsettings differs from the tracked empty template.'
    }
}

function Get-PayloadFiles([string]$Directory) {
    $root = (Resolve-Path -LiteralPath $Directory).Path
    Get-ChildItem -LiteralPath $root -Recurse -Force | ForEach-Object {
        if ($_.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'The payload contains a reparse point.' }
        if (!$_.PSIsContainer) { [IO.Path]::GetRelativePath($root, $_.FullName).Replace('\', '/') }
    }
}

function New-PortableManifest([string]$Directory, [string]$Version, [int]$BuildNumber) {
    $manifest = 'lscode-portable.json'
    $files = @(Get-PayloadFiles $Directory | Where-Object { $_ -notin @('appsettings.json', $manifest) })
    if ('LSCode.WebView.exe' -notin $files) { throw 'The publish output is missing LSCode.WebView.exe.' }
    @{
        version = $Version
        buildNumber = $BuildNumber
        files = @($files + $manifest | Sort-Object)
    } | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $Directory $manifest) -Encoding utf8NoBOM
}
