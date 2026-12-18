<p align="center">
  <img src="assets/readme/hero.svg" alt="dsh-cloudflare-browser-run — real browser access for DeepSeek Harness" width="100%">
</p>

# dsh-cloudflare-browser-run

A DeepSeek Harness plugin that adds Cloudflare Browser Run tools: rendered markdown, screenshots, PDFs, and multi-page crawls via Cloudflare's headless browser.

> Port of [pi-cloudflare-browser-run](https://github.com/RetiredPhysicist/pi-plugins/tree/main/packages/pi-cloudflare-browser-run).

[English](README.md) · [中文](README.zh.md)

## Overview

The built-in `web_fetch` retrieves the raw HTTP response, so pages that render content with JavaScript can come back without their main content. This plugin sends requests through Cloudflare Browser Run:

- **markdown** of public pages, including SPA/JS-rendered content
- **screenshots** (PNG) and **PDFs** saved locally
- multi-page **crawls** with status polling

## Quick start

```sh
dsh plugin --profile web add dsh-cloudflare-browser-run
```

Configure credentials in your profile/settings layer:

```yaml
- id: cloudflare-browser-run
  name: dsh-cloudflare-browser-run
  config:
    cf_api_token: <your token>
    cf_account_id: <your account id>
```

Token: Cloudflare dashboard → API Tokens → **Browser Rendering: Edit** template.
Account id: `dash.cloudflare.com/<ACCOUNT_ID>/...`.

## Tools

| tool | what it does |
|---|---|
| `browse` | fetch a public URL → clean markdown (default); `action` = `screenshot` \| `pdf` |
| `screenshot` | save the page as PNG locally, returns the file path |
| `pdf` | save the page as PDF locally, returns the file path |
| `crawl` | multi-page crawl via Browser Run `/crawl` (markdown by default; waits for small limits) |
| `crawl_status` | poll / fetch results for a crawl job id |

## Config

| key | required | meaning |
|---|---|---|
| `cf_api_token` | ✅ | your API token (Browser Rendering:Edit) |
| `cf_account_id` | ✅ | your Cloudflare account id |
| `cf_api_base` | – | API base override |
| `output_dir` | – | where screenshots/PDFs land (default OS temp) |

## Privacy

- **Public web only**: URLs are checked before any API call; localhost, private IPs, IPv6 literals, and URLs with userinfo are rejected.
- The token lives only in your config file — never logged, never stored by the plugin.
- Requests go to the Cloudflare Browser Run API using the configured account and token.

## Development

```bash
npm install
npm run typecheck
npm test          # SSRF guard / config / API shape
npm run build
```

Live API test (not part of `npm test`):

```bash
DSH_TEST_CF_TOKEN=<token> DSH_TEST_CF_ACCOUNT=<account> node --import tsx tests/real/real-cf.mjs
```

## License

MIT
