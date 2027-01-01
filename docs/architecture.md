# Website architecture

The SharpTS website is deliberately more than a static marketing site. Its
production backend and site generator are TypeScript programs compiled to .NET
by SharpTS, making the deployed application a continuous integration example
for the language itself.

## Build-time flow

```text
server.ts + supervisor.ts ── SharpTS AOT compiler ──> HTTP server DLL
worker.ts                  ── SharpTS AOT compiler ──> worker executable
site modules + JSON        ── SharpTS interpreter ──> localized HTML/CSS
browser/site-entry.ts            ── TypeScript + esbuild ──> split browser JS/CSS
```

The build assembles those outputs under `artifacts/self-host`. Development and
production both run that same bundle: .NET Aspire provides local orchestration,
while `Dockerfile.selfhost` creates the Linux production image.

The Node build scripts and SharpTS generator share the parser in
`src/SharpTS.Www.SelfHost/sharp-ts-source.ts`. It validates the
[source pin](configuration.md#sharpts-source-pin) used for API extraction,
compiler builds, documentation and conformance. Published benchmark evidence
may come from the pinned commit or a verified ancestor and retains its own
run revision.

Page renderers share the HTML head, navigation, assets and metadata in
`site-layout.ts`. Editorial and API pages also use `docs-layout.ts` for the
documentation shell. Each page family owns its body and component styles.

## Runtime components

### HTTP server

`server.ts` serves generated files and owns HTTP-level policy: security headers,
same-origin checks, request-size and body-time limits, per-client rate limiting,
health endpoints, structured request logs, and graceful draining.

`config.ts` validates every limit before the listener starts. Forwarded client
identity is accepted only from an explicit trusted peer or an opted-in private
platform proxy.

Both builds run `scripts/precompress.mjs` on the completed public directory.
The host negotiates Brotli, gzip and identity by weight, sends a separate
ETag per representation and varies cache entries by `Accept-Encoding`. Only
the stylesheet and fingerprinted browser files listed by the site manifest
are immutable. HTML, JSON and stable script URLs require revalidation.

### Supervisor

`supervisor.ts` is the security boundary between the public API and executable
user code. It validates the execution contract, bounds the queue and concurrent
workers, applies timeout/output/memory limits, clears the worker environment,
terminates process trees, and maps worker failures into stable API responses.

### Worker

Each accepted execution starts a fresh `worker.ts` process. The worker reads one
JSON request from stdin, invokes SharpTS's public execution service, writes one
JSON response to stdout, and exits. Guest output is captured separately so it
cannot corrupt the process protocol.

```text
Browser
  │ POST /api/run
  ▼
HTTP server ── validated request ──> Supervisor
                                        │ spawn + stdin JSON
                                        ▼
                                  Isolated worker
                                        │
                         Lexer → Parser → TypeChecker
                              ↙                    ↘
                       Interpreter             IL compiler
```

The worker intentionally has no independent timeout. The supervisor is the sole
owner of cancellation and resource enforcement, which avoids competing timers
across the process boundary.

## Shared execution contract

`SharpTS.Www.Shared/execution-contract.ts` contains the application-owned
request, response, preset, and worker payload types plus normalization helpers.
The self-host compatibility facade re-exports it. Operating-system APIs remain
behind narrow local interfaces because SharpTS supplies its own Node-compatible
runtime types. The browser and supervisor validate JSON again before use.

## Static generation and localization

The generator is separated into path/configuration, localization, safe HTML,
filesystem, validation/build, and page-markup modules. Each of the five culture
directories contains `common.json`, `home.json`, `conformance.json` and `performance.json`.
English defines the recursive dotted-key shape; every leaf
must be a string, and French, Spanish, German, and Simplified Chinese must have
identical keys and named-placeholder sets. Catalogs are read with
`readFileSync`/`JSON.parse` at build time and are not shipped to the browser.
It emits direct path-based routes rather than selecting culture at request time.
CSS sources are concatenated deterministically. The browser manifest identifies
fingerprinted entries and chunks. The playground works with a textarea
while CodeMirror loads independently. Dependencies and fonts are bundled
locally so the production Content Security Policy needs no CDN.

Templates use strict named interpolation (`{count}`, `{duration}`, `{stage}`),
including repeated values and locale-specific ordering. The static generator
and browser import the same formatter. Localized hero and playground comments
are composed with typed TypeScript code bodies during rendering.

`showcase-data.ts` is the typed source of truth for displayed examples, expected
output, execution surface, and the human-reviewed feature matrix revision. The
build runs worker-compatible examples through both isolated modes and verifies
full-CLI interop by interpretation and compiled IL execution.

Run `npm run verify` after installing dependencies to check sources, API
extraction, browser behavior and budgets without a compiled site. The
budget checker follows esbuild's static imports for each entry. A separate
homepage startup measurement includes the editor and its dependencies.
After the self-host build, `test:generated` verifies structure and SHA-256
snapshots and `test:browser-bundle` loads the published HTML and scripts
from that build.

## Development topology

`scripts/run.ps1` and `scripts/run.sh` build the full bundle before launching the
Aspire AppHost. Aspire allocates the local endpoint and passes its public origin
to the compiled server so same-origin validation sees the browser-facing URL.
The production container skips Aspire and launches the same server DLL directly
as a non-root user.
