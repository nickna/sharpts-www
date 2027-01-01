# SharpTS website

[![Self-host container](https://github.com/nickna/sharpts-www/actions/workflows/self-host-container.yml/badge.svg)](https://github.com/nickna/sharpts-www/actions/workflows/self-host-container.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

This is the source for [sharpts.dev](https://sharpts.dev), the website and live
playground for [SharpTS](https://github.com/nickna/SharpTS)—a TypeScript
interpreter and ahead-of-time compiler for .NET.

The site is also a working demonstration of SharpTS. Its production HTTP
server, static-site generator, and isolated playground worker are written in
TypeScript and compiled to .NET assemblies by SharpTS. The browser controller
is ordinary TypeScript bundled with esbuild. No Blazor runtime or third-party
CDN is required in production.

The build executes every example shown on the homepage in interpreter and
compiler modes and checks its displayed output. The marketing claims are part
of the test suite.

## How it works

```text
Localized JSON + typed showcase data ──> SharpTS generator ──> HTML/CSS
                                                                  │
Browser ── POST /api/run ──> SharpTS HTTP server                   │
                                  │                               │
                                  └─> isolated worker ──> SharpTS execution
                                      (one process per request)
```

Playground code never runs inside the HTTP server. The supervisor enforces a
bounded queue, concurrency, timeout, output, and Linux memory limits, then
starts a fresh worker with a cleared environment. See the
[architecture guide](docs/architecture.md) for the complete build and runtime
design.

The homepage entry and its static imports have a 25 KiB Brotli budget.
The 165 KiB startup budget also counts the dynamically loaded editor. The
build precompresses HTML, CSS, JavaScript and JSON with Brotli and gzip.

## Prerequisites

- [.NET 10 SDK](https://dotnet.microsoft.com/download/dotnet/10.0)
- [Node.js 22.22.2+ (22.x), 24.15+ (24.x), or 26+](https://nodejs.org/)
- Git with submodule support
- PowerShell 7 for the verification scripts
- Docker, only for the authoritative Linux isolation test

## Run locally

Clone the repository with its pinned SharpTS source:

```bash
git clone --recurse-submodules https://github.com/nickna/sharpts-www.git
cd sharpts-www
```

Then build the self-hosted bundle and launch the Aspire development host:

```powershell
./scripts/run.ps1
```

On Linux or macOS:

```bash
./scripts/run.sh
```

Aspire prints the local `sharpts-www` endpoint. The scripts rebuild the SharpTS
server, generated site, browser bundle, and worker before starting it, so source
changes are never masked by stale compiled output.

## Verify changes

Run these checks on a fresh checkout with the pinned submodule and PowerShell 7.
They run independently of the compiled application.

```bash
npm ci
npm run verify
```

To validate only the JSON catalogs, recursive key parity, and named
placeholders, run `npm run check:i18n`.

Build and exercise the compiled application with:

```bash
npm run build:self-host -- --configuration Debug
npm run test:generated
npm run test:browser-bundle
npx playwright install --only-shell chromium
npm run test:e2e
dotnet build src/SharpTS.Www.AppHost/SharpTS.Www.AppHost.csproj -c Debug
npm run test:apphost-manifest
```

The PowerShell and Bash build scripts are thin wrappers over the same Node
orchestrator. The full Linux worker-isolation, compression, and shutdown suite
runs with Docker:

```powershell
npm run test:isolation
```

See the [configuration reference](docs/configuration.md) for every setting. To
accept an intentional generated-output change after review, run
`npm run snapshot:update` and commit the updated snapshot.

The performance workflow is one command. With no source option it uses the
currently pinned SharpTS revision:

```powershell
.\scripts\refresh-performance-benchmarks.ps1
```

Use `-Latest` to fetch SharpTS `main`, or `-Tag v1.0.12` to benchmark a release.
The script runs the benchmarks, rebuilds and verifies the site, then offers to
create, push, and open a pull request. Use `-Publish` to accept that offer up
front or `-NoPublish` to leave the verified changes locally.

Publishing requires a clean website checkout at the fetched base revision.
A branch with unrelated commits cannot be published by this workflow.

The website owns the canonical snapshot at
`benchmarks/cross-runtime/snapshots/latest.json`; the SharpTS repository never
needs a benchmark-only commit or second pull request. A failed run restores the
source pin and published evidence while retaining diagnostics under
`artifacts/benchmark-refresh/`.

## Repository map

| Path | Purpose |
| --- | --- |
| `src/SharpTS.Www.SelfHost` | SharpTS-compiled server, supervisor, generator, localization, and browser source |
| `src/SharpTS.Www.Shared` | Execution contracts shared by browser, host, and worker |
| `src/SharpTS.Www.Worker` | Single-request process that executes playground code |
| `src/SharpTS.Www.AppHost` | Development-only .NET Aspire orchestration |
| `lib/SharpTS` | Pinned SharpTS git submodule used to build the site |
| `scripts` | Reproducible build, verification, run, and container workflows |
| `tests/browser` | Fast DOM-level tests for browser behavior and API contracts |
| `tests/unit` | Server policy, queue, configuration, and generator tests |
| `tests/e2e` | Browser tests against the compiled SharpTS host |

Generated output belongs under `artifacts/` and is not committed.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) before making
changes, particularly if you touch the playground supervisor, worker isolation,
or localization resources.

Security reports follow [SECURITY.md](SECURITY.md); support and conduct
expectations are in [SUPPORT.md](SUPPORT.md) and
[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## License

This website is available under the [MIT License](LICENSE), matching SharpTS.
