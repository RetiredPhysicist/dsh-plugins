<p align="center">
  <img src="assets/readme/hero.svg" alt="dsh-all-search AnySearch web search for DeepSeek Harness" width="100%">
</p>

# dsh-all-search

Adds a web-search provider to DeepSeek Harness, registered into `ctx.web`. AnySearch is one MCP gateway that takes a single API key. Optional **TinyFish** adds news and academic search, and an optional full-browser fetch for JavaScript-heavy pages. Optional **DeepSeek** Search/Fetch (`deepseek_api_key`) uses the same Bearer key as the chat API and runs inside the wrapper (the plugin registers one search provider).

When `api_key` is set, queries go to that gateway. When it is absent, the same `anysearch` provider stays available and searches via **Firecrawl** `POST /v1/search` with no `Authorization` header (keyless). Set optional `firecrawl_api_key` to send `Authorization: Bearer` and use your own quota. NAT/CI runners that share an egress IP share that keyless daily credit pool.

With `firecrawl_api_key`, developer-intent queries (repo / issue / PR / commit / skill) try the **Firecrawl Developer Index** first. If it fails or returns nothing, they continue through the existing search providers.

With `tinyfish_api_key`, news and academic queries try TinyFish first (`domain_type=news` / `research_paper`), then DeepSeek (if configured), then AnySearch or Firecrawl. Set `tinyfish_fetch: true` / `deepseek_fetch: true` to register those as fetch providers (off by default; the host usually supplies its own fetch provider).

> Port of [pi-all-search](https://github.com/RetiredPhysicist/pi-plugins/tree/main/packages/pi-all-search).

[English](README.md) · [中文](README.zh.md)

## Overview

This plugin adds AnySearch, TinyFish, DeepSeek, Firecrawl, and Parallel as optional search backends behind one provider. Without an AnySearch key, keyless Firecrawl and the other configured backends are still available.

## Quick start

```sh
dsh plugin --profile web add dsh-all-search
```

The provider registers as `anysearch` on `ctx.web`. The built-in `web_search` tool calls it; when multiple providers are available, the profile must select one.

```yaml
- id: all-search
  name: dsh-all-search
  config:
    api_key: <your anysearch key>   # optional
```

| key | required | meaning |
|---|---|---|
| `api_key` | - | AnySearch key. When set, queries use the AnySearch gateway. |
| `base_url` | - | MCP endpoint override |
| `firecrawl_api_key` | - | optional Firecrawl key (Bearer quota). Also enables the Developer Index branch for repo/issue/PR/skill queries |
| `tinyfish_api_key` | - | optional TinyFish key. Enables free news/academic search and full-browser fetch. |
| `tinyfish_fetch` | - | register TinyFish as the fetch provider (default `false`; the host usually supplies a local fetch provider) |
| `deepseek_api_key` | - | optional DeepSeek key. Enables DeepSeek Search inside the `anysearch` wrapper (`POST /v1/tools/search`). |
| `deepseek_fetch` | - | register DeepSeek as a fetch provider (default `false`; same reason as `tinyfish_fetch`) |
| `parallel_search_fallback` | - | allow one [keyless Parallel](https://docs.parallel.ai/integrations/mcp/quickstart) attempt after an eligible keyless Firecrawl miss (default `false`) |

Without an AnySearch key the provider still reports `available() = true` and searches Firecrawl keyless. Hosts that share an egress IP (NAT, CI) share those daily credits; set `firecrawl_api_key` for a private quota.

Search routing tries the Developer Index first for developer queries when `firecrawl_api_key` is set, then TinyFish for news or academic queries when `tinyfish_api_key` is set. DeepSeek is next if configured. If an AnySearch key is set, AnySearch is the last stop. Otherwise the plugin tries TinyFish if it has a key and hasn't been tried, then Firecrawl.

Set `parallel_search_fallback: true` in the existing `all-search` config to allow recovery for general web searches. This applies only when the final provider is keyless Firecrawl and it returns no sources, hits 402/429 or a 5xx response, or fails to connect. Parallel uses the host's existing network route and its free allowance. If Parallel is unavailable or returns no sources, the Firecrawl result or error is returned.

## Privacy

- Keys live only in your config file -- never logged.
- With `api_key`, the query and result count are sent to the AnySearch gateway; the gateway forwards the query to its configured backends.
- Without `api_key`, the query goes to Firecrawl `/v1/search`.
- With `tinyfish_api_key`, queries and fetched URLs are sent to TinyFish, which records them under its `/usage` endpoint.
- With `deepseek_api_key`, queries go to DeepSeek `tools/search` (and optionally `tools/fetch`); same privacy posture as the DeepSeek chat API.
- With `parallel_search_fallback: true`, eligible failed or empty searches send the query to `mcp.parallel.ai` with a fixed plugin User-Agent and anonymous access. Enabling it sends query text to Parallel.

## Development

```bash
npm install
npm run typecheck
npm test          # result parsing / maxResults / HTTP errors / keyless Firecrawl routing
npm run build
```

Live search test:

```bash
node --import tsx tests/real/real-search.mjs
```

## License

MIT
