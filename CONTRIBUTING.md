# Contributing to the SharpTS website

Thanks for helping make SharpTS easier to discover, understand, and try.

## Set up the repository

The site builds against an exact SharpTS commit stored as a git submodule:

```bash
git clone --recurse-submodules https://github.com/nickna/sharpts-www.git
cd sharpts-www
npm ci
```

If you already cloned without submodules, run:

```bash
git submodule update --init --recursive
```

You need the .NET 10 SDK and Node.js 22.22.2+ (22.x), 24.15+ (24.x), or 26+. Start the complete development
topology with `scripts/run.ps1` on Windows or `scripts/run.sh` on Linux/macOS.
The [architecture guide](docs/architecture.md) explains the build and runtime
boundaries in more detail.

## Understand the build

Three different TypeScript environments intentionally coexist:

1. The server, supervisor, configuration, queue, and static-generator modules
   compile to .NET through the pinned SharpTS submodule.
2. `worker.ts` compiles to a separate executable so untrusted playground code
   cannot run in the HTTP process.
3. Files under `browser/` compile with TypeScript and bundle with esbuild.

Do not edit files under `artifacts/`; they are disposable build output. Changes
to the SharpTS language implementation belong in the upstream SharpTS repository
and should reach this repository by updating the submodule commit and the
[source pin](docs/configuration.md#sharpts-source-pin) together.

## Keep changes safe and reviewable

- Preserve the process boundary between the HTTP server and playground worker.
- Keep worker limits and request cancellation enforced by `supervisor.ts`.
- Treat worker stdin/stdout as a private JSON protocol; update both sides when
  its shape changes. Boundary values belong in `SharpTS.Www.Shared` and must be
  validated before use.
- Avoid remote browser assets. The Content Security Policy permits first-party
  scripts, styles, fonts, and images only.
- Prefer small modules with explicit boundary types over unchecked data
  coercion.
- Keep displayed examples in `showcase-data.ts`; the build must execute them and
  match their advertised output in both modes.

## Localization

Localization lives in `locales/<culture>/{common,home,conformance,performance}.json`.
Every dotted English message key must exist in French, Spanish, German, and
Simplified Chinese. The generator validates recursive key parity, string leaves,
and identical named-placeholder sets before emitting path-based routes (`/`,
`/fr`, `/es`, `/de`, and `/zh-Hans`).

When adding or renaming text, update the matching catalog in all five culture
directories. Use named placeholders such as `{count}` or `{duration}` and pass
values through the shared formatter; positional tokens are not supported. Run
`npm run check:i18n` and the generated-site test.

## Run checks

The contributor checks run on a fresh checkout with the pinned submodule and PowerShell 7 installed.

```bash
npm ci
npm run verify
```

For server, generator, localization, CSS, or worker changes, also check the
published HTML and browser assets together in the same compiled bundle.

```bash
npm run build:self-host -- --configuration Debug
npm run test:generated
npm run test:browser-bundle
npx playwright install --only-shell chromium
npm run test:e2e
```

The platform scripts call this same build orchestrator. Changes to worker
isolation, resource limits, shutdown, proxy trust, compression, or request
validation should also pass `npm run test:isolation`.

Biome owns formatting and linting for TypeScript, JavaScript, and project JSON.
Use `npm run check:write` for safe automatic fixes, then inspect the diff.
SharpTS-specific source keeps a few documented adapter casts required by its
Node compatibility declarations.

Generated output is protected by reviewed SHA-256 hashes. After inspecting an
intentional site or asset change, run `npm run snapshot:update`; the command
requires the explicit acceptance flag embedded in the npm script.

## Refresh performance benchmarks

From the website repository root, refresh the pinned cross-runtime benchmark
evidence, regenerate the site, and run every required check with one command:

```powershell
.\scripts\refresh-performance-benchmarks.ps1
```

Pass `-Latest` to fetch SharpTS `main`, or `-Tag v1.0.12` to select a release.
After all checks pass, the script offers to create a branch, commit only the
workflow-owned files, push it, and open a GitHub pull request. `-Publish` accepts
that offer non-interactively. `-NoPublish` keeps the results as local changes.

Publishing requires a clean checkout at the fetched base revision. The
workflow rechecks the website inputs before branching and checks the final
diff before pushing. Use `-NoPublish` for local runs with pending changes or with
`-SkipVerification`.

The canonical evidence belongs to this repository at
`benchmarks/cross-runtime/snapshots/latest.json`, so publication requires one
website pull request rather than a second SharpTS snapshot commit. Failed runs
restore the original source pin, submodule checkout, and published snapshots.
Diagnostic files remain under `artifacts/benchmark-refresh/`.

## Contribute documentation

Editorial documentation lives under `src/SharpTS.Www.SelfHost/docs/`. Edit the
Markdown source that corresponds to the published `/docs/...` route and keep its
metadata in `docs-manifest.ts` accurate. The `/docs` overview is sourced from
`docs/index.md`.

The API reference under `/docs/api` is generated from the public declarations in
the pinned SharpTS source. Fix API documentation at its upstream source and then
regenerate the catalog with `npm run generate:api`. Do not edit generated HTML,
the API catalog, or anything under `artifacts/` directly; those files are build
output and will be replaced.

Before opening a pull request, keep the scope focused, explain externally visible
behavior, and call out security-sensitive changes explicitly.
