#requires -Version 7.0

[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$repoRoot = Split-Path -Parent $PSScriptRoot
$refreshScript = Join-Path $PSScriptRoot 'refresh-performance-benchmarks.ps1'
$scratch = Join-Path ([IO.Path]::GetTempPath()) ("sharpts benchmark refresh tests $([Guid]::NewGuid().ToString('N'))")
$fixtureRoot = Join-Path $scratch 'website fixture with spaces'
$sharpTsRoot = Join-Path $fixtureRoot 'lib/SharpTS'
$canonicalRelative = 'benchmarks/cross-runtime/snapshots/latest.json'
$canonicalSnapshot = Join-Path $fixtureRoot $canonicalRelative
$utf8 = [Text.UTF8Encoding]::new($false)

function Assert-True {
    param([object]$Condition, [Parameter(Mandatory)] [string]$Message)
    if (-not [bool]$Condition) { throw "FAIL: $Message" }
}

function Assert-Contains {
    param([string]$Actual, [string]$Expected, [Parameter(Mandatory)] [string]$Message)
    if (-not $Actual.Contains($Expected, [StringComparison]::OrdinalIgnoreCase)) {
        throw "FAIL: $Message`nExpected to contain: $Expected`nActual: $Actual"
    }
}

function Invoke-Git {
    param([Parameter(Mandatory)] [string[]]$Arguments)
    $output = @(& git @Arguments 2>&1)
    if ($LASTEXITCODE -ne 0) { throw "Fixture Git command failed: git $($Arguments -join ' ')`n$($output -join "`n")" }
    return @($output)
}

function Reset-CanonicalSnapshot {
    [void](Invoke-Git @('-C', $fixtureRoot, 'restore', '--source=HEAD', '--worktree', '--', $canonicalRelative))
}

function Invoke-Refresh {
    param(
        [Parameter(Mandatory)] [string]$Mode,
        [string[]]$Arguments = @()
    )

    $savedMode = $env:BENCHMARK_REFRESH_TEST_MODE
    $savedLocation = Get-Location
    $messages = @()
    $succeeded = $true
    try {
        $env:BENCHMARK_REFRESH_TEST_MODE = $Mode
        Set-Location $scratch
        try {
            $invocationParameters = @{
                RepositoryRoot = $fixtureRoot
                SkipVerification = '-Publish' -notin $Arguments -or '-SkipVerification' -in $Arguments
            }
            if ('-Latest' -in $Arguments) { $invocationParameters.Latest = $true }
            $tagIndex = [Array]::IndexOf($Arguments, '-Tag')
            if ($tagIndex -ge 0) { $invocationParameters.Tag = $Arguments[$tagIndex + 1] }
            if ('-Publish' -in $Arguments) { $invocationParameters.Publish = $true }
            else { $invocationParameters.NoPublish = $true }
            $messages = @(& $refreshScript @invocationParameters *>&1 |
                ForEach-Object { $_.ToString() })
        }
        catch {
            $succeeded = $false
            $messages += $_.Exception.Message
        }
    } finally {
        Set-Location $savedLocation
        $env:BENCHMARK_REFRESH_TEST_MODE = $savedMode
    }
    return [pscustomobject]@{ Succeeded = $succeeded; Output = ($messages -join "`n") }
}

try {
    [IO.Directory]::CreateDirectory((Split-Path -Parent $canonicalSnapshot)) | Out-Null
    [IO.Directory]::CreateDirectory($sharpTsRoot) | Out-Null
    [IO.File]::WriteAllText((Join-Path $sharpTsRoot 'fixture-source.txt'), "fixture`n", $utf8)
    [IO.File]::WriteAllText($canonicalSnapshot, "old canonical snapshot`n", $utf8)

    $runnerPath = Join-Path $sharpTsRoot 'benchmarks/cross-runtime/run-benchmarks.ps1'
    [IO.Directory]::CreateDirectory((Split-Path -Parent $runnerPath)) | Out-Null
    $runnerSource = @'
[CmdletBinding()]
param([int]$Launches, [string]$OutputDirectory, [string]$RepositoryRoot)
$ErrorActionPreference = 'Stop'
$mode = $env:BENCHMARK_REFRESH_TEST_MODE
if ($mode -eq 'runner-failure') { throw 'fixture runner failure' }
if ($mode -eq 'change-input') {
    [IO.File]::WriteAllText((Join-Path $RepositoryRoot '../../unrelated.txt'), "unexpected edit`n")
}
[IO.Directory]::CreateDirectory($OutputDirectory) | Out-Null
if ($mode -eq 'missing-output') { return }
if ($mode -eq 'invalid-json') {
    [IO.File]::WriteAllText((Join-Path $OutputDirectory 'snapshot.json'), '{broken json')
    return
}
$revision = (& git -C $RepositoryRoot rev-parse HEAD).Trim()
if ($mode -eq 'revision-mismatch') { $revision = 'f' * 40 }
$measurements = @(1..$Launches | ForEach-Object {
    [ordered]@{ launch = $_; mean = 1.0; minimum = 0.9; standardDeviation = 0.1; sampleCount = 10; innerIterations = 1; sampledDuration = 300.0 }
})
$runtimes = @(
    [ordered]@{ id = 'interpreter'; status = 'measured'; measurements = $measurements }
    [ordered]@{ id = 'compiled'; status = 'measured'; measurements = $measurements }
    [ordered]@{ id = 'node'; status = 'measured'; measurements = $measurements }
    [ordered]@{ id = 'bun'; status = 'missing'; reason = 'unavailable' }
)
$snapshot = [ordered]@{
    schemaVersion = 1
    run = [ordered]@{
        revision = [ordered]@{ commit = $revision; dirty = ($mode -eq 'dirty-metadata') }
        tools = [ordered]@{ runtimes = @(
            [ordered]@{ id = 'interpreter'; selected = $true; available = $true; version = $revision }
            [ordered]@{ id = 'compiled'; selected = $true; available = $true; version = $revision }
            [ordered]@{ id = 'node'; selected = $true; available = $true; version = 'vfixture' }
            [ordered]@{ id = 'bun'; selected = $true; available = $false; version = $null }
        ) }
    }
    methodology = [ordered]@{
        harnessVersion = 4
        id = 'performance-now-confirmed-batches-v4'
        timingScope = 'inProcessWorkload'
        clock = 'performance.now'
        validation = [ordered]@{ mode = 'optionalExpectedNumericResult'; timing = 'beforeAndAfterSampling' }
        sampling = [ordered]@{ reportedDecimalPlaces = 7 }
    }
    cases = @([ordered]@{ id = 'fixture/case?n=1'; runtimes = $runtimes })
}
switch ($mode) {
    'legacy-methodology' {
        $snapshot.methodology.harnessVersion = 2
        $snapshot.methodology.id = 'performance-now-confirmed-probe-auto-batched-v2'
        $snapshot.methodology.Remove('validation')
        $snapshot.methodology.Remove('sampling')
    }
    'unsupported-methodology' { $snapshot.methodology.harnessVersion = 99 }
    'mismatched-methodology' { $snapshot.methodology.harnessVersion = 3 }
    'incorrect-validation' { $snapshot.methodology.validation.timing = 'duringSampling' }
    'incorrect-precision' { $snapshot.methodology.sampling.reportedDecimalPlaces = 4 }
}
$json = $snapshot | ConvertTo-Json -Depth 12
[IO.File]::WriteAllText((Join-Path $OutputDirectory 'snapshot.json'), $json + [Environment]::NewLine, [Text.UTF8Encoding]::new($false))
'@
    [IO.File]::WriteAllText($runnerPath, $runnerSource, $utf8)

    $validatorPath = Join-Path $sharpTsRoot 'benchmarks/cross-runtime/validate-snapshot.ps1'
    $validatorSource = @'
[CmdletBinding()]
param([Parameter(Mandatory, Position = 0)][string[]]$Path)
foreach ($item in $Path) {
    if ($env:BENCHMARK_REFRESH_TEST_MODE -eq 'validator-failure') { throw 'fixture validator failure' }
    if ($env:BENCHMARK_REFRESH_TEST_MODE -eq 'staged-validator-failure' -and $item -like '*.tmp') {
        throw 'fixture staged validator failure'
    }
    [void](Get-Content -LiteralPath $item -Raw | ConvertFrom-Json)
}
'@
    [IO.File]::WriteAllText($validatorPath, $validatorSource, $utf8)

    [void](Invoke-Git @('init', $sharpTsRoot))
    [void](Invoke-Git @('-C', $sharpTsRoot, 'config', 'core.autocrlf', 'false'))
    [void](Invoke-Git @('-C', $sharpTsRoot, 'config', 'user.name', 'Benchmark Refresh Tests'))
    [void](Invoke-Git @('-C', $sharpTsRoot, 'config', 'user.email', 'benchmark-refresh@example.invalid'))
    [void](Invoke-Git @('-C', $sharpTsRoot, 'add', '.'))
    [void](Invoke-Git @('-C', $sharpTsRoot, 'commit', '-m', 'fixture'))
    $fixtureRevisionOutput = @(Invoke-Git @('-C', $sharpTsRoot, 'rev-parse', 'HEAD'))
    $fixtureRevision = ([string]$fixtureRevisionOutput[-1]).Trim()
    [IO.File]::WriteAllText((Join-Path $fixtureRoot 'sharpts-source.env'),
        "SHARPTS_SOURCE_REVISION=$fixtureRevision`nSHARPTS_RELEASE_VERSION=`n", $utf8)
    $siteSnapshot = Join-Path $fixtureRoot 'src/SharpTS.Www.SelfHost/site.snapshot.json'
    [IO.Directory]::CreateDirectory((Split-Path -Parent $siteSnapshot)) | Out-Null
    [IO.File]::WriteAllText($siteSnapshot, "{`"version`":2,`"files`":[]}`n", $utf8)
    $stylesheet = 'src/SharpTS.Www.SelfHost/styles/01-app.css'
    $stylesRoot = Split-Path -Parent (Join-Path $fixtureRoot $stylesheet)
    [void][IO.Directory]::CreateDirectory($stylesRoot)
    [IO.File]::WriteAllText((Join-Path $fixtureRoot $stylesheet), 'body { color: black }', $utf8)
    [IO.File]::WriteAllText((Join-Path $fixtureRoot 'unrelated.txt'), "clean unrelated file`n", $utf8)
    [IO.File]::WriteAllText((Join-Path $fixtureRoot '.gitignore'), "artifacts/`n", $utf8)

    [void](Invoke-Git @('init', $fixtureRoot))
    [void](Invoke-Git @('-C', $fixtureRoot, 'config', 'core.autocrlf', 'false'))
    [void](Invoke-Git @('-C', $fixtureRoot, 'config', 'user.name', 'Benchmark Refresh Tests'))
    [void](Invoke-Git @('-C', $fixtureRoot, 'config', 'user.email', 'benchmark-refresh@example.invalid'))
    [void](Invoke-Git @('-C', $fixtureRoot, 'add', '.'))
    [void](Invoke-Git @('-C', $fixtureRoot, 'commit', '-m', 'website fixture'))

    $sharpRemote = Join-Path $scratch 'sharp-remote.git'
    [void](Invoke-Git @('init', '--bare', $sharpRemote))
    [void](Invoke-Git @('-C', $sharpTsRoot, 'branch', '-M', 'main'))
    [void](Invoke-Git @('-C', $sharpTsRoot, 'remote', 'add', 'origin', $sharpRemote))
    [void](Invoke-Git @('-C', $sharpTsRoot, 'tag', 'v1.2.3', $fixtureRevision))
    [void](Invoke-Git @('-C', $sharpTsRoot, 'push', '-u', 'origin', 'main', '--tags'))

    $websiteRemote = Join-Path $scratch 'website-remote.git'
    [void](Invoke-Git @('init', '--bare', $websiteRemote))
    [void](Invoke-Git @('-C', $fixtureRoot, 'branch', '-M', 'main'))
    [void](Invoke-Git @('-C', $fixtureRoot, 'remote', 'add', 'origin', $websiteRemote))
    [void](Invoke-Git @('-C', $fixtureRoot, 'push', '-u', 'origin', 'main'))

    $tokens = $null
    $parseErrors = $null
    [void][Management.Automation.Language.Parser]::ParseFile($refreshScript, [ref]$tokens, [ref]$parseErrors)
    Assert-True ($parseErrors.Count -eq 0) 'Refresh script has PowerShell syntax errors.'

    $success = Invoke-Refresh 'success'
    Assert-True $success.Succeeded "Successful fixture refresh failed:`n$($success.Output)"
    Assert-Contains $success.Output 'Website verification was skipped' 'The skipped checks were not reported.'
    Assert-True (-not $success.Output.Contains('verification checks passed')) 'Skipped checks were reported as passing.'
    Assert-True ((Get-Content -LiteralPath $canonicalSnapshot -Raw).Contains('fixture/case?n=1')) `
        'Successful refresh did not publish the candidate.'

    foreach ($failureMode in @('runner-failure', 'missing-output', 'invalid-json', 'validator-failure',
        'staged-validator-failure', 'dirty-metadata', 'revision-mismatch', 'unsupported-methodology',
        'mismatched-methodology', 'incorrect-validation', 'incorrect-precision')) {
        Reset-CanonicalSnapshot
        $before = [IO.File]::ReadAllBytes($canonicalSnapshot)
        $failure = Invoke-Refresh $failureMode
        Assert-True (-not $failure.Succeeded) "Failure mode '$failureMode' unexpectedly succeeded."
        Assert-True ([Convert]::ToBase64String([IO.File]::ReadAllBytes($canonicalSnapshot)) -ceq [Convert]::ToBase64String($before)) `
            "Failure mode '$failureMode' changed the canonical snapshot."
    }

    Reset-CanonicalSnapshot
    $pinnedPath = Join-Path $fixtureRoot 'sharpts-source.env'
    [IO.File]::WriteAllText($pinnedPath,
        "SHARPTS_SOURCE_REVISION=$('f' * 40)`nSHARPTS_RELEASE_VERSION=`n", $utf8)
    $pinnedBefore = [IO.File]::ReadAllBytes($canonicalSnapshot)
    $pinnedFailure = Invoke-Refresh 'success'
    Assert-True (-not $pinnedFailure.Succeeded) 'A pre-existing source-pin edit was accepted.'
    Assert-Contains $pinnedFailure.Output 'managed website files already contain changes' `
        'Managed-file preflight error was not actionable.'
    Assert-True ([Convert]::ToBase64String([IO.File]::ReadAllBytes($canonicalSnapshot)) -ceq [Convert]::ToBase64String($pinnedBefore)) `
        'Managed-file rejection changed the canonical snapshot.'
    [void](Invoke-Git @('-C', $fixtureRoot, 'restore', '--source=HEAD', '--worktree', '--', 'sharpts-source.env'))

    Reset-CanonicalSnapshot
    [IO.File]::WriteAllText((Join-Path $sharpTsRoot 'fixture-source.txt'), "dirty source`n", $utf8)
    $dirtyBefore = [IO.File]::ReadAllBytes($canonicalSnapshot)
    $dirtyFailure = Invoke-Refresh 'success'
    Assert-True (-not $dirtyFailure.Succeeded) 'Unrelated dirty SharpTS source was accepted.'
    Assert-Contains $dirtyFailure.Output 'SharpTS checkout contains changes' 'Dirty-source error was not actionable.'
    Assert-True ([Convert]::ToBase64String([IO.File]::ReadAllBytes($canonicalSnapshot)) -ceq [Convert]::ToBase64String($dirtyBefore)) `
        'Dirty-source rejection changed the canonical snapshot.'
    [void](Invoke-Git @('-C', $sharpTsRoot, 'restore', '--source=HEAD', '--worktree', '--', 'fixture-source.txt'))

    Reset-CanonicalSnapshot
    $unrelatedPath = Join-Path $fixtureRoot 'unrelated.txt'
    [IO.File]::WriteAllText($unrelatedPath, "preserve this unrelated edit`n", $utf8)
    $unrelatedRefresh = Invoke-Refresh 'success'
    Assert-True $unrelatedRefresh.Succeeded "Unrelated website edit blocked the refresh:`n$($unrelatedRefresh.Output)"
    Assert-True ([IO.File]::ReadAllText($unrelatedPath).Contains('preserve this unrelated edit')) `
        'The refresh overwrote an unrelated website edit.'
    Reset-CanonicalSnapshot
    $dirtyPublish = Invoke-Refresh 'success' @('-Publish')
    Assert-True (-not $dirtyPublish.Succeeded) 'Publication accepted unrelated website changes.'
    Assert-Contains $dirtyPublish.Output 'clean website checkout' 'Dirty inputs should prevent publication.'
    [void](Invoke-Git @('-C', $fixtureRoot, 'restore', '--source=HEAD', '--worktree', '--', 'unrelated.txt'))

    foreach ($file in @($stylesheet, 'src/SharpTS.Www.SelfHost/styles/99-local.css')) {
        $path = Join-Path $fixtureRoot $file
        [IO.File]::WriteAllText($path, 'body { color: blue }', $utf8)
        $withStyle = Invoke-Refresh 'success' @('-Publish')
        Assert-True (-not $withStyle.Succeeded) "Publication accepted a local stylesheet at $file."
        Assert-Contains $withStyle.Output 'clean website checkout' 'CSS affects the published snapshot.'
        Assert-Contains ([IO.File]::ReadAllText($path)) 'blue' 'The refresh overwrote local CSS.'
        if ($file -eq $stylesheet) {
            [void](Invoke-Git @('-C', $fixtureRoot, 'restore', '--worktree', '--', $file))
        } else {
            [IO.File]::Delete($path)
        }
    }

    [IO.File]::WriteAllText((Join-Path $sharpTsRoot 'latest-source.txt'), "latest source`n", $utf8)
    [void](Invoke-Git @('-C', $sharpTsRoot, 'add', 'latest-source.txt'))
    [void](Invoke-Git @('-C', $sharpTsRoot, 'commit', '-m', 'latest source fixture'))
    $latestRevision = ([string]@(Invoke-Git @('-C', $sharpTsRoot, 'rev-parse', 'HEAD'))[-1]).Trim()
    [void](Invoke-Git @('-C', $sharpTsRoot, 'push', 'origin', 'HEAD:main'))
    [void](Invoke-Git @('-C', $sharpTsRoot, 'checkout', '--detach', $fixtureRevision))

    [IO.File]::WriteAllText($pinnedPath,
        "SHARPTS_SOURCE_REVISION=$fixtureRevision`r`nSHARPTS_RELEASE_VERSION=`r`n", $utf8)
    [void](Invoke-Git @('-C', $fixtureRoot, 'update-index', '--assume-unchanged', '--', 'sharpts-source.env'))
    try {
        $latestRefresh = Invoke-Refresh 'success' @('-Latest')
    } finally {
        [void](Invoke-Git @('-C', $fixtureRoot, 'update-index', '--no-assume-unchanged', '--', 'sharpts-source.env'))
    }
    Assert-True $latestRefresh.Succeeded "Latest-source refresh failed:`n$($latestRefresh.Output)"
    Assert-Contains ([IO.File]::ReadAllText($pinnedPath)) "SHARPTS_SOURCE_REVISION=$latestRevision" `
        'Latest-source refresh did not update the exact source pin.'
    Assert-True (([string]@(Invoke-Git @('-C', $sharpTsRoot, 'rev-parse', 'HEAD'))[-1]).Trim() -ceq $latestRevision) `
        'Latest-source refresh did not check out the fetched main revision.'
    [void](Invoke-Git @('-C', $fixtureRoot, 'restore', '--source=HEAD', '--worktree', '--',
        $canonicalRelative, 'sharpts-source.env'))
    [void](Invoke-Git @('-C', $sharpTsRoot, 'checkout', '--detach', $fixtureRevision))

    $tagRefresh = Invoke-Refresh 'legacy-methodology' @('-Tag', 'v1.2.3')
    Assert-True $tagRefresh.Succeeded "Tagged-source refresh failed:`n$($tagRefresh.Output)"
    Assert-Contains ([IO.File]::ReadAllText($pinnedPath)) 'SHARPTS_RELEASE_VERSION=1.2.3' `
        'Tagged-source refresh did not set the release version.'
    Assert-True (([string]@(Invoke-Git @('-C', $sharpTsRoot, 'rev-parse', 'HEAD'))[-1]).Trim() -ceq $fixtureRevision) `
        'Tagged-source refresh did not check out the tagged commit.'
    [void](Invoke-Git @('-C', $fixtureRoot, 'restore', '--source=HEAD', '--worktree', '--',
        $canonicalRelative, 'sharpts-source.env'))

    $missingTagBefore = [IO.File]::ReadAllBytes($canonicalSnapshot)
    $missingTag = Invoke-Refresh 'success' @('-Tag', 'v9.9.9')
    Assert-True (-not $missingTag.Succeeded) 'A nonexistent SharpTS release tag was accepted.'
    Assert-True ([Convert]::ToBase64String([IO.File]::ReadAllBytes($canonicalSnapshot)) -ceq
        [Convert]::ToBase64String($missingTagBefore)) 'A missing-tag failure changed the canonical snapshot.'
    Assert-True (([string]@(Invoke-Git @('-C', $sharpTsRoot, 'rev-parse', 'HEAD'))[-1]).Trim() -ceq $fixtureRevision) `
        'A missing-tag failure did not restore the original SharpTS checkout.'

    Reset-CanonicalSnapshot
    $artifactRoot = Join-Path $fixtureRoot 'artifacts/benchmark-refresh'
    [IO.Directory]::CreateDirectory($artifactRoot) | Out-Null
    $staleDirectory = Join-Path $artifactRoot 'stale-output'
    [IO.Directory]::CreateDirectory($staleDirectory) | Out-Null
    [IO.File]::WriteAllText((Join-Path $staleDirectory 'snapshot.json'), "stale candidate`n", $utf8)
    $staleBefore = [IO.File]::ReadAllBytes($canonicalSnapshot)
    $staleFailure = Invoke-Refresh 'missing-output'
    Assert-True (-not $staleFailure.Succeeded) 'Missing-output run reused a stale snapshot.'
    Assert-True ([Convert]::ToBase64String([IO.File]::ReadAllBytes($canonicalSnapshot)) -ceq [Convert]::ToBase64String($staleBefore)) `
        'Stale-output rejection changed the canonical snapshot.'

    $lockPath = Join-Path $artifactRoot 'refresh.lock'
    $heldLock = [IO.File]::Open($lockPath, [IO.FileMode]::OpenOrCreate, [IO.FileAccess]::ReadWrite, [IO.FileShare]::None)
    try {
        $locked = Invoke-Refresh 'success'
        Assert-True (-not $locked.Succeeded) 'Concurrent refresh was not rejected.'
        Assert-Contains $locked.Output 'already running' 'Concurrent-refresh error was not clear.'
    } finally {
        $heldLock.Dispose()
    }

    $fakeBin = Join-Path $scratch 'fake-bin'
    [IO.Directory]::CreateDirectory($fakeBin) | Out-Null
    # Exercise the full verification and publication path without running the
    # real website checks recursively. The script must target the fixture root.
    $fakeNpm = Join-Path $fakeBin 'npm.cmd'
    $fakeNpmSource = @'
@echo off
if not exist sharpts-source.env exit /b 4
echo %2>>artifacts\npm.log
exit /b 0
'@
    [IO.File]::WriteAllText($fakeNpm, $fakeNpmSource, $utf8)
    $fakeGh = Join-Path $fakeBin 'gh.cmd'
    $fakeGhSource = @'
@echo off
if /I "%BENCHMARK_REFRESH_FAKE_GH_MODE%"=="auth-failure" if /I "%1"=="auth" exit /b 3
if /I "%1"=="auth" exit /b 0
if /I "%1"=="pr" (
  echo https://github.example/fixture/pull/1
  exit /b 0
)
exit /b 2
'@
    [IO.File]::WriteAllText($fakeGh, $fakeGhSource, $utf8)
    if (-not $IsWindows) {
        $fakeNpm = Join-Path $fakeBin 'npm'
        $fakeNpmSource = @'
#!/bin/sh
test -f sharpts-source.env || exit 4
echo "$2" >>artifacts/npm.log
'@
        [IO.File]::WriteAllText($fakeNpm, $fakeNpmSource.Replace("`r`n", "`n"), $utf8)
        [IO.File]::SetUnixFileMode($fakeNpm,
            [IO.UnixFileMode]::UserRead -bor [IO.UnixFileMode]::UserWrite -bor [IO.UnixFileMode]::UserExecute)
        $fakeGh = Join-Path $fakeBin 'gh'
        $fakeGhSource = @'
#!/bin/sh
if [ "$BENCHMARK_REFRESH_FAKE_GH_MODE" = "auth-failure" ] && [ "$1" = "auth" ]; then exit 3; fi
if [ "$1" = "auth" ]; then exit 0; fi
if [ "$1" = "pr" ]; then
  echo https://github.example/fixture/pull/1
  exit 0
fi
exit 2
'@
        [IO.File]::WriteAllText($fakeGh, $fakeGhSource, $utf8)
        [IO.File]::SetUnixFileMode($fakeGh,
            [IO.UnixFileMode]::UserRead -bor [IO.UnixFileMode]::UserWrite -bor [IO.UnixFileMode]::UserExecute)
    }
    $savedPath = $env:PATH
    $savedFakeGhMode = $env:BENCHMARK_REFRESH_FAKE_GH_MODE
    try {
        $env:PATH = "$fakeBin$([IO.Path]::PathSeparator)$savedPath"
        $skipped = Invoke-Refresh 'success' @('-SkipVerification', '-Publish')
        Assert-True (-not $skipped.Succeeded) 'An unverified run was eligible for publication.'
        Assert-Contains $skipped.Output 'requires -NoPublish' 'Skipped verification should prevent publication.'

        $env:BENCHMARK_REFRESH_FAKE_GH_MODE = 'auth-failure'
        $authFailure = Invoke-Refresh 'success' @('-Publish')
        Assert-True (-not $authFailure.Succeeded) 'Failed GitHub authentication was accepted.'
        Assert-Contains $authFailure.Output 'auth status' 'GitHub authentication failure was not reported.'
        Assert-True ((Get-Content -LiteralPath $canonicalSnapshot -Raw).Contains('fixture/case?n=1')) `
            'GitHub authentication failure discarded valid benchmark results.'
        Assert-True (([string]@(Invoke-Git @('-C', $fixtureRoot, 'branch', '--show-current'))[-1]).Trim() -ceq 'main') `
            'GitHub authentication failure created a publication branch.'
        Reset-CanonicalSnapshot

        $env:BENCHMARK_REFRESH_FAKE_GH_MODE = ''
        [void](Invoke-Git @('-C', $fixtureRoot, 'switch', '-c', 'unrelated-feature'))
        [IO.File]::WriteAllText($unrelatedPath, "feature change`n", $utf8)
        [void](Invoke-Git @('-C', $fixtureRoot, 'commit', '-am', 'unrelated change'))
        $feature = Invoke-Refresh 'success' @('-Publish')
        Assert-True (-not $feature.Succeeded) 'A feature branch was eligible for benchmark publication.'
        Assert-Contains $feature.Output 'match origin/main' 'The refresh did not check the requested base.'
        Reset-CanonicalSnapshot
        [void](Invoke-Git @('-C', $fixtureRoot, 'switch', 'main'))

        $lateEdit = Invoke-Refresh 'change-input' @('-Publish')
        Assert-True (-not $lateEdit.Succeeded) 'An edit during the refresh was eligible for publication.'
        Assert-Contains $lateEdit.Output 'inputs changed' 'The refresh did not recheck the website inputs.'
        Assert-Contains ([IO.File]::ReadAllText($unrelatedPath)) 'unexpected edit' 'The refresh overwrote a late edit.'
        Reset-CanonicalSnapshot
        [void](Invoke-Git @('-C', $fixtureRoot, 'restore', '--worktree', '--', 'unrelated.txt'))
        $remoteRefs = @(Invoke-Git @('--git-dir', $websiteRemote, 'branch', '--list', 'codex/*'))
        Assert-True ($remoteRefs.Count -eq 0) 'A failed publication pushed a branch.'

        $published = Invoke-Refresh 'success' @('-Publish')
    } finally {
        $env:PATH = $savedPath
        $env:BENCHMARK_REFRESH_FAKE_GH_MODE = $savedFakeGhMode
    }
    Assert-True $published.Succeeded "Fixture PR publication failed:`n$($published.Output)"
    $checks = @(Get-Content -LiteralPath (Join-Path $fixtureRoot 'artifacts/npm.log') -Tail 5)
    Assert-True (($checks -join ',') -ceq 'build:self-host,snapshot:update,verify,test:generated,test:browser-bundle') `
        "The publication workflow skipped website checks: $checks"
    Assert-Contains $published.Output 'https://github.example/fixture/pull/1' `
        'Successful publication did not report the pull-request URL.'
    $publishedBranch = ([string]@(Invoke-Git @('-C', $fixtureRoot, 'branch', '--show-current'))[-1]).Trim()
    Assert-True $publishedBranch.StartsWith('codex/benchmark-refresh-', [StringComparison]::Ordinal) `
        'Publication did not create a dedicated benchmark branch.'
    $remoteBranch = Invoke-Git @('--git-dir', $websiteRemote, 'rev-parse', "refs/heads/$publishedBranch")
    $remoteRevision = ([string]@($remoteBranch)[-1]).Trim()
    Assert-True ($remoteRevision -match '^[0-9a-f]{40}$') 'Publication did not push the benchmark branch.'
    $parent = Invoke-Git @('--git-dir', $websiteRemote, 'rev-parse', "$remoteRevision^")
    $base = Invoke-Git @('--git-dir', $websiteRemote, 'rev-parse', 'refs/heads/main')
    Assert-True ($parent -ceq $base) 'The published commit has the wrong base.'
    $changed = @(Invoke-Git @('--git-dir', $websiteRemote, 'diff', '--name-only', $base, $remoteRevision))
    Assert-True (($changed -join ',') -ceq $canonicalRelative) "Unexpected published files: $changed"

    Write-Host 'Performance benchmark refresh tests passed.'
} finally {
    if (Test-Path -LiteralPath $scratch) {
        Remove-Item -LiteralPath $scratch -Recurse -Force -ErrorAction SilentlyContinue
    }
}
