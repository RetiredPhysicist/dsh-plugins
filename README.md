# dsh-plugins

[English](README.md) · [中文](README.zh.md)

[![CI](https://github.com/RetiredPhysicist/dsh-plugins/actions/workflows/ci.yml/badge.svg)](https://github.com/RetiredPhysicist/dsh-plugins/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/dsh-all-search?label=npm)](https://www.npmjs.com/package/dsh-all-search)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](#license)

Plugins for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (`dsh`). Each package is a Cordis plugin under `packages/`, with its own npm name and version.

These plugins add web search, browser automation, shell-history recording, long-term memory, multimodal tools, and an additional LLM provider to DeepSeek Harness.

## Packages

| package | version | npm | what it adds |
| --- | --- | --- | --- |
| [`dsh-all-search`](packages/dsh-all-search) | 0.2.29 | [`dsh-all-search`](https://www.npmjs.com/package/dsh-all-search) | Search provider `anysearch` on `ctx.web`, with optional AnySearch, Firecrawl, TinyFish, DeepSeek, and Parallel backends. |
| [`dsh-atuin`](packages/dsh-atuin) | 0.1.10 | [`dsh-atuin`](https://www.npmjs.com/package/dsh-atuin) | Appends each typed prompt to local [atuin](https://github.com/atuinsh/atuin) history. |
| [`dsh-cloudflare-browser-run`](packages/dsh-cloudflare-browser-run) | 0.2.22 | [`dsh-cloudflare-browser-run`](https://www.npmjs.com/package/dsh-cloudflare-browser-run) | Tools `browse`, `screenshot`, `pdf`, `crawl`, `crawl_status` via Cloudflare Browser Run. |
| [`dsh-codebuddy-sdk`](packages/dsh-codebuddy-sdk) | 0.1.18 | [`dsh-codebuddy-sdk`](https://www.npmjs.com/package/dsh-codebuddy-sdk) | LLM adapter on `ctx.llm` for the local CodeBuddy CLI. |
| [`dsh-dejavu-memory`](packages/dsh-dejavu-memory) | 0.5.17 | [`dsh-dejavu-memory`](https://www.npmjs.com/package/dsh-dejavu-memory) | Tools `dejavu_boot`, `dejavu_read`, `dejavu_search`, `dejavu_create`, `dejavu_update`, `dejavu_delete`. |
| [`dsh-gemini-multimodal`](packages/dsh-gemini-multimodal) | 0.1.20 | [`dsh-gemini-multimodal`](https://www.npmjs.com/package/dsh-gemini-multimodal) | Tools `media_understand`, `media_transcribe`, `image_generate`, `read_document`. |

Versions match `packages/<name>/package.json` in this tree. Every package has an English and a Chinese README, for example `packages/dsh-all-search/README.md` and `README.zh.md`.

Every package is MIT. There is no root `LICENSE`; the grant is the file inside the package you install.

## How a plugin fits

A profile lists the package. The package's `cordis.patch.yml` inserts one plugin row. The plugin then registers on the host service it depends on.

```mermaid
flowchart LR
  profile[dsh profile] --> patch["cordis.patch.yml"]
  patch --> row[plugin row]
  row --> web["ctx.web"]
  row --> tools["ctx.tools"]
  row --> llm["ctx.llm"]
  web --> search[dsh-all-search]
  tools --> browser[dsh-cloudflare-browser-run]
  tools --> memory[dsh-dejavu-memory]
  tools --> gemini[dsh-gemini-multimodal]
  row --> atuin[dsh-atuin]
  llm --> codebuddy[dsh-codebuddy-sdk]
```

`dsh-atuin` does not register a tool. It listens for `session/event` of type `user/message` and runs `atuin history start` / `atuin history end`.

| package | host surface | outside the process |
| --- | --- | --- |
| `dsh-all-search` | `ctx.web` search provider `anysearch` | AnySearch MCP, Firecrawl, TinyFish, DeepSeek, Parallel |
| `dsh-atuin` | `session/event` | local `atuin` binary |
| `dsh-cloudflare-browser-run` | `ctx.tools` | Cloudflare Browser Run API |
| `dsh-codebuddy-sdk` | `ctx.llm` adapter | local `codebuddy` CLI |
| `dsh-dejavu-memory` | `ctx.tools` | your DejaVu MCP server |
| `dsh-gemini-multimodal` | `ctx.tools` | Gemini REST, or local `agy` |

## Install

All packages declare Node `>=26`. Install into a Harness profile (`--profile` selects the profile; without it dsh uses the default profile):

```sh
dsh plugin --profile web add dsh-all-search
dsh plugin --profile web add dsh-atuin
dsh plugin --profile web add dsh-cloudflare-browser-run
dsh plugin --profile web add dsh-dejavu-memory
dsh plugin --profile web add dsh-gemini-multimodal
dsh plugin --profile web add dsh-codebuddy-sdk
```

Keys and endpoints go in the profile row that overrides the inserted plugin. The patch files insert the row without credentials. Example for the browser plugin:

```yaml
- id: cloudflare-browser-run
  name: dsh-cloudflare-browser-run
  config:
    cf_api_token: <your token>
    cf_account_id: <your account id>
```

Option tables, required binaries, and privacy notes are in each package README.

## Develop

Work inside one package (each keeps its own lockfile):

```bash
cd packages/<pkg>
npm ci
npm run typecheck
npm test
npm run build
```


`dsh-codebuddy-sdk` also has `npm run test:ci` (unit tests, no CLI). `dsh-gemini-multimodal` also has `npm run test:ci`, which runs the same test files as `npm test`.

The test suites are offline; live checks under each package's `tests/real/` are not part of `npm test` or CI.

Root CI (`.github/workflows/ci.yml`) runs on `main`, on pull requests, and on `workflow_dispatch`. It typechecks and tests the packages whose files changed; when no package changed (for example a root-only change), it runs all packages. Node 26.

## Release

Bump the version in that package's `package.json`, commit, then tag the current commit:

```bash
script/release-tag.sh <pkg>
git push origin <pkg>-v<version>
```

`script/release-tag.sh dsh-all-search` reads `packages/dsh-all-search/package.json` and creates `dsh-all-search-v0.2.29` when that file says `0.2.29`. The tag does not bump the version.

`.github/workflows/publish.yml` matches `dsh-*-v*`, checks the tag version against `package.json`, installs with `npm ci`, runs typecheck, tests, and build for that package, and runs `npm publish --access public` with OIDC.

## License

MIT, per package. See `packages/<name>/LICENSE`.
