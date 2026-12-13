# Use sibling files for swaps so they stay on the same volume.
function Get-ViewerHash([string]$Path) {
    $sha = [Security.Cryptography.SHA256]::Create()
    try {
        $stream = [IO.File]::OpenRead($Path)
        try { [BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-', '') }
        finally { $stream.Dispose() }
    } finally { $sha.Dispose() }
}

function Assert-ViewerFolder([string]$Folder) {
    $item = Get-Item -Force -LiteralPath $Folder
    if (!$item.PSIsContainer -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
        throw "Expected a regular folder: $Folder"
    }
}

function Copy-ViewerFile([string]$Source, [string]$Destination) {
    $hash = Get-ViewerHash $Source
    if ((Test-Path -LiteralPath $Destination) -and (Get-ViewerHash $Destination) -eq $hash) { return }
    $temp = "$Destination.$([guid]::NewGuid()).tmp"
    try {
        [IO.File]::Copy($Source, $temp)
        if ((Get-ViewerHash $temp) -ne $hash) { throw "Staging failed: $Destination" }
        if ([IO.File]::Exists($Destination)) {
            [IO.File]::Replace($temp, $Destination, "$temp.old")
            [IO.File]::Delete("$temp.old")
        } else {
            [IO.File]::Move($temp, $Destination)
        }
    } finally {
        if ([IO.File]::Exists($temp)) { [IO.File]::Delete($temp) }
    }
}

function Install-ViewerUpdate([string]$Folder, [string]$Expected) {
    Assert-ViewerFolder $Folder
    $exe = Join-Path $Folder 'typst_viewer.exe'
    $previous = Join-Path $Folder 'typst_viewer.previous.exe'
    $pending = Join-Path $Folder 'typst_viewer.next'
    if ((Get-ViewerHash $pending) -ne $Expected) { throw 'Pending update hash mismatch.' }
    if ((Get-ViewerHash $exe) -eq $Expected) {
        [IO.File]::Delete($pending)
        return
    }
    # Windows normally permits renaming a running executable. The open window
    # keeps its image and unsaved buffer. Never terminate a viewer process.
    $older = "$previous.$([guid]::NewGuid()).tmp"
    if ([IO.File]::Exists($previous)) { [IO.File]::Move($previous, $older) }
    try {
        [IO.File]::Move($exe, $previous)
        try {
            [IO.File]::Move($pending, $exe)
            if ((Get-ViewerHash $exe) -ne $Expected) { throw 'Installed hash mismatch.' }
        } catch {
            if ([IO.File]::Exists($exe)) { [IO.File]::Move($exe, $pending) }
            [IO.File]::Move($previous, $exe)
            throw
        }
    } catch {
        if ([IO.File]::Exists($older)) { [IO.File]::Move($older, $previous) }
        throw
    }
    if ([IO.File]::Exists($older)) {
        try { [IO.File]::Delete($older) }
        catch { Write-Warning "A previous version is still in use: $older" }
    }
}
