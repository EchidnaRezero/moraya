param(
    [ValidateSet('publish','rollback','finish','check')]
    [string]$Action = 'publish',
    [ValidatePattern('^[A-F0-9]{64}$')]
    [string]$Expected
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).ProviderPath
Set-Location -LiteralPath $root
. (Join-Path $PSScriptRoot 'install.ps1')
$local = Join-Path $root 'local'
$folder = Join-Path $env:LOCALAPPDATA 'TypstViewer'
$exe = Join-Path $folder 'typst_viewer.exe'
$pending = Join-Path $folder 'typst_viewer.next'
$log = Join-Path $local 'update.log'
$manifest = 'src-tauri\Cargo.toml'
$binary = Join-Path $root 'src-tauri\target\release\typst_viewer.exe'
$copy = Join-Path $local 'typst_viewer.exe'
$env:GIT_TERMINAL_PROMPT = '0'
$ssh = Join-Path $env:WINDIR 'System32\OpenSSH\ssh.exe'
$env:GIT_SSH_COMMAND = 'C:/Windows/System32/OpenSSH/ssh.exe -o BatchMode=yes'

function Invoke-Checked([string]$Program, [string[]]$Arguments) {
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program $Arguments failed ($LASTEXITCODE)" }
}

function Assert-Release([string]$Commit) {
    if ((Invoke-Checked git @('branch','--show-current')) -ne 'viewer') { throw 'Switch to viewer first.' }
    if ((Invoke-Checked git @('rev-parse','HEAD')) -ne $Commit) { throw 'HEAD changed.' }
    if (Invoke-Checked git @('status','--porcelain','--untracked-files=normal')) {
        throw 'Commit the intended changes and keep the working tree clean.'
    }
}

function Assert-Destination {
    $aliasName = Invoke-Checked git @('config','--local','--get','viewer.sshHost')
    $login = Invoke-Checked git @('config','--local','--get','viewer.githubLogin')
    $urls = @(Invoke-Checked git @('remote','get-url','--push','--all','origin'))
    if ($aliasName -notmatch '^[a-z0-9.-]+$' -or $login -notmatch '^[a-z0-9-]+$' -or
        $urls.Count -ne 1 -or $urls[0] -ine "git@$($aliasName):$login/moraya.git") {
        throw 'Expected a single pinned SSH destination for the fork.'
    }
    Write-Host "Destination: $($urls[0]) viewer"
    if ((Get-Service ssh-agent).Status -ne 'Running') {
        Start-Service ssh-agent
        Invoke-Checked (Join-Path (Split-Path $ssh) 'ssh-add.exe') @('-l') | Out-Null
    }
    $settings = Invoke-Checked $ssh @('-G',"git@$aliasName")
    if (!($settings -match '^hostname github\.com$') -or !($settings -match '^identityfile ')) {
        throw 'Check the Windows OpenSSH host alias and identity.'
    }
    # GitHub's SSH greeting is printed on stderr and exits with code 1.
    $ErrorActionPreference = 'Continue'
    $greeting = (& $ssh -o BatchMode=yes -T "git@$aliasName" 2>&1 | Out-String)
    $status = $LASTEXITCODE
    $ErrorActionPreference = 'Stop'
    if ($status -ne 1 -or !$greeting.Contains("Hi $login!")) {
        throw 'SSH login did not match the pinned account.'
    }
}

function Test-Workspace {
    $free = (Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory * 1KB
    $disk = (Get-Item $root).PSDrive.Free
    Write-Host ("Available RAM {0:N1} GiB, disk {1:N1} GiB" -f ($free/1GB), ($disk/1GB))
    Assert-ViewerFolder $root
    Assert-ViewerFolder $folder
    Assert-ViewerFolder $local
    if (![IO.File]::Exists($exe)) { throw 'Typst Viewer must already be installed.' }
    if ($Action -eq 'rollback') { return }
    if ($free -lt 1GB -or $disk -lt 3GB) { throw 'Insufficient space for the local build.' }
    foreach ($program in 'cargo.exe','pnpm.cmd','node.exe','typst.exe','git.exe') {
        Get-Command $program -ErrorAction Stop | Out-Null
    }
}

function Clear-ViewerBuild {
    # Only remove this checkout's generated folders. Reject redirected roots.
    foreach ($relative in 'src-tauri','src-tauri\target','build','.svelte-kit','node_modules') {
        $path = Join-Path $root $relative
        if (Test-Path -LiteralPath $path) {
            Assert-ViewerFolder $path
            if ((Resolve-Path -LiteralPath $path).ProviderPath -ne $path) { throw "Unexpected path: $path" }
        }
    }
    if (Invoke-Checked git @('ls-files','--','src-tauri/target','build','.svelte-kit','node_modules')) {
        throw 'A generated folder contains tracked files.'
    }
    Invoke-Checked cargo @('clean','--manifest-path',$manifest,'--target-dir',(Join-Path $root 'src-tauri\target'))
    Invoke-Checked git @('clean','-fdX','--','build/','.svelte-kit/','node_modules/')
}

function Write-UpdateLog([string]$Message) {
    Add-Content -LiteralPath $log -Value "$(Get-Date -Format s) $Message" -Encoding UTF8
    Write-Host $Message
}

function Complete-Update([string]$Hash) {
    Install-ViewerUpdate $folder $Hash
    Write-UpdateLog "Installed $Hash. Reopen the app to use the new version."
}

if ($Action -eq 'finish') {
    if (!$Expected) { throw 'Expected hash is required.' }
    try {
        while ([IO.File]::Exists($pending)) {
            if ((Get-ViewerHash $pending) -ne $Expected) { return }
            try { Complete-Update $Expected; return }
            catch [IO.IOException], [UnauthorizedAccessException] {
                if (!(Get-Process typst_viewer -ErrorAction SilentlyContinue)) { throw }
                Start-Sleep -Seconds 4
            }
        }
    } catch { Write-UpdateLog "Update failed: $_"; throw }
    return
}

Test-Workspace
if (Test-Path -LiteralPath $pending) { throw 'An update is pending. Check local\update.log.' }
if ($Action -eq 'rollback') {
    $source = Join-Path $folder 'typst_viewer.previous.exe'
    if (![IO.File]::Exists($source)) { throw 'No previous version available.' }
} else {
    $commit = Invoke-Checked git @('rev-parse','HEAD')
    Assert-Release $commit
    Assert-Destination
    $version = Invoke-Checked node.exe @('scripts/version.mjs')
    $tag = "viewer-v$version"
    $ref = "refs/tags/$tag"
    $published = Invoke-Checked git @('ls-remote','--tags','origin',$ref)
    if ($published -and ($published -split '\s+')[0] -ne $commit) { throw "Already released: $tag" }
    & (Join-Path $root 'tests\install.ps1')
    if ($Action -eq 'check') { return }
    Invoke-Checked pnpm.cmd @('install','--frozen-lockfile','--ignore-scripts')
    foreach ($step in 'check','build','test') { Invoke-Checked pnpm.cmd @($step) }
    foreach ($step in 'test','build') {
        Invoke-Checked cargo @($step,'--locked','--release','-j','2','--manifest-path',$manifest)
    }
    $source = $binary
    $testedHash = Get-ViewerHash $source
    Assert-Release $commit
    Assert-Destination
    if ([Diagnostics.FileVersionInfo]::GetVersionInfo($source).ProductVersion -ne $version) {
        throw 'Executable version mismatch.'
    }
    $output = Join-Path $local "releases\$tag"
    [IO.Directory]::CreateDirectory($output) | Out-Null
    Assert-ViewerFolder $output
    $filename = "TypstViewer-$version-windows-x64.exe"
    $asset = Join-Path $output $filename
    if ([IO.File]::Exists($asset) -and (Get-ViewerHash $asset) -ne $testedHash) {
        throw "Existing release differs. Prepare a new version: $tag"
    }
    Copy-ViewerFile $source $asset
    [IO.File]::WriteAllText((Join-Path $output 'SHA256SUMS.txt'), "$testedHash  $filename`n")
    Invoke-Checked git @('push','--atomic','origin',"$($commit):refs/heads/viewer","$($commit):$ref")
    $tagged = Invoke-Checked git @('ls-remote','--tags','origin',$ref)
    if (!$tagged -or ($tagged -split '\s+')[0] -ne $commit) { throw 'Remote tag mismatch.' }
    Invoke-Checked git @('fetch','--no-tags','origin',"$($ref):$ref")
    Write-Host "Release files ready for GitHub Releases: $output"
    $remote = Invoke-Checked git @('ls-remote','--heads','origin','refs/heads/viewer')
    if (($remote -split '\s+')[0] -ne $commit) { throw 'Remote revision mismatch.' }
    if ((Get-ViewerHash $source) -ne $testedHash) { throw 'Release binary changed.' }
    Copy-ViewerFile (Join-Path $root 'src-tauri\icons\viewer.ico') (Join-Path $folder 'TypstViewer.ico')
}
$hash = Get-ViewerHash $source
Copy-ViewerFile $source $copy
Copy-ViewerFile $copy $pending
try {
    Complete-Update $hash
} catch [IO.IOException], [UnauthorizedAccessException] {
    if (!(Get-Process typst_viewer -ErrorAction SilentlyContinue)) { throw }
    Write-UpdateLog "Waiting for open windows to close before installing $hash"
    Start-Process -WindowStyle Hidden -FilePath "$PSHOME\powershell.exe" -ArgumentList @(
        '-NoProfile','-NonInteractive','-File',('"' + $PSCommandPath + '"'),'finish',$hash
    )
}
if ($Action -eq 'publish') { Clear-ViewerBuild }
