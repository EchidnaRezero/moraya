$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '..\scripts\install.ps1')
$dir = Join-Path ([IO.Path]::GetTempPath()) ("viewer-test-" + [guid]::NewGuid())
[IO.Directory]::CreateDirectory($dir) | Out-Null
$exe = Join-Path $dir 'typst_viewer.exe'
$pending = Join-Path $dir 'typst_viewer.next'
$previous = Join-Path $dir 'typst_viewer.previous.exe'
$copy = Join-Path $dir 'copy'
try {
    [IO.File]::WriteAllText($exe, "before")
    [IO.File]::WriteAllText($pending, "after")
    $first = Get-ViewerHash $exe
    $second = Get-ViewerHash $pending
    Copy-ViewerFile $exe $copy
    Copy-ViewerFile $pending $copy
    if ((Get-ViewerHash $copy) -ne $second) { throw 'Staging failed' }
    $failed = $false
    try { Install-ViewerUpdate $dir $first } catch { $failed = $true }
    if (!$failed -or (Get-ViewerHash $exe) -ne $first) { throw 'Hash guard failed' }
    $lock = [IO.File]::Open($exe, 'Open', 'Read', 'Read')
    try {
        $failed = $false
        try { Install-ViewerUpdate $dir $second } catch { $failed = $true }
        if (!$failed -or !(Test-Path $pending)) { throw 'Lock handling failed' }
    } finally { $lock.Dispose() }
    Install-ViewerUpdate $dir $second
    if ((Get-ViewerHash $previous) -ne $first) { throw 'Backup failed' }
    Copy-ViewerFile $previous $pending
    Install-ViewerUpdate $dir $first
    if ((Get-ViewerHash $exe) -ne $first -or (Get-ViewerHash $previous) -ne $second) {
        throw 'Rollback failed'
    }
    Write-Host 'Install tests passed.'
} finally {
    foreach ($path in @($exe, $pending, $previous, $copy)) {
        if ([IO.File]::Exists($path)) { [IO.File]::Delete($path) }
    }
    [IO.Directory]::Delete($dir)
}
