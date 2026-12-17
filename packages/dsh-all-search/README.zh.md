<p align="center">
  <img src="assets/readme/hero.zh.svg" alt="dsh-all-search —— 给 DeepSeek Harness 加 AnySearch 搜索" width="100%">
</p>

# dsh-all-search

给 DeepSeek Harness 加一个网页搜索 provider,注册进 `ctx.web`。AnySearch 是单 MCP 网关,一把 API key 聚合 exa / tavily / firecrawl / context7 等多家搜索。可选的 **TinyFish** 补充免费新闻与学术搜索,其全浏览器 Fetch 能渲染 JavaScript 重的页面。可选 **DeepSeek** Search/Fetch（`deepseek_api_key`）与聊天共用 Bearer key，在 wrapper 内竞争（不会再注册第二个 search provider）。

配置了 api_key 时查询走 AnySearch 网关。没有 AnySearch key 时，同一个 anysearch provider 仍可用，改走 Firecrawl POST /v1/search，不带 Authorization（keyless）。若设置可选的 firecrawl_api_key，则发送 Authorization: Bearer 并使用你自己的配额。共享出口 IP 的 NAT/CI 会共用这份无 key 日额度。

设置 tinyfish_api_key 后,新闻与学术查询优先走 TinyFish(`domain_type=news` / `research_paper`),再 DeepSeek（若配置）,再 AnySearch 或 Firecrawl。设置 `tinyfish_fetch: true` / `deepseek_fetch: true` 会注册对应 fetch provider（默认关——宿主通常自带本地 fetch；Harness 服务端也已内置 DeepSeek Search，本插件路径与 pi-all-search 对齐）。

> 由 [pi-all-search](https://github.com/RetiredPhysicist/pi-plugins/tree/main/packages/pi-all-search) 移植。

[English](README.md) · [中文](README.zh.md)

## 为什么需要它

dsh 自带 Exa / Perplexity / DeepSeek 搜索。本插件补 AnySearch:一把 key 多个后端,不用为每家单独配凭据。

## 快速开始

```sh
dsh plugin --profile web add dsh-all-search
```

provider 以 `anysearch` 注册到 `ctx.web`,内置的 `web_search` 工具会自动识别,与自带 provider 并存。

```yaml
- id: all-search
  name: dsh-all-search
  config:
    api_key: <你的 anysearch key>   # 可选
```

| 键 | 必填 | 说明 |
|---|---|---|
| `api_key` | – | AnySearch key。配置后查询走 AnySearch 网关。 |
| `base_url` | – | MCP 端点覆盖 |
| `firecrawl_api_key` | – | 可选 Firecrawl key（Bearer 配额）。配置后也会启用 Developer Index 分支 |
| `tinyfish_api_key` | – | 可选 TinyFish key。启用免费新闻/学术搜索与全浏览器 Fetch |
| `tinyfish_fetch` | – | 把 TinyFish 注册为 fetch provider（默认 `false`,宿主通常自带本地 fetch provider） |
| `deepseek_api_key` | – | 可选 DeepSeek key。在 `anysearch` wrapper 内启用 DeepSeek Search（`POST /v1/tools/search`） |
| `deepseek_fetch` | – | 把 DeepSeek 注册为 fetch provider（默认 `false`，原因同 `tinyfish_fetch`） |
| `parallel_search_fallback` | – | 允许符合条件的无密钥 Firecrawl 搜索失败后尝试一次 [Parallel](https://docs.parallel.ai/integrations/mcp/quickstart)（默认 `false`） |

没有 AnySearch key 时 provider 仍 available() = true，走 Firecrawl keyless。共享出口 IP 的 NAT/CI 会共用日额度；需要独立配额时设置 firecrawl_api_key。

配置对应密钥后，开发者查询优先走 Developer Index，新闻或学术查询优先走 TinyFish。接着尝试已配置的 DeepSeek。如果配置了 AnySearch，最后由 AnySearch 处理；否则先尝试尚未调用的 TinyFish（若已配置），再走 Firecrawl。

在现有的 `all-search` 配置中设置 `parallel_search_fallback: true`，即可为普通网页搜索启用兜底。只有无密钥 Firecrawl 返回空结果、额度用尽或遇到连接或服务错误时，才尝试 Parallel。该请求沿用宿主的网络出口，使用免费额度。若 Parallel 不可用或没有结果，则返回原来的 Firecrawl 结果或错误。

## 隐私

- key 只存在于你的配置文件——不写日志
- 有 api_key 时只向 AnySearch 网关发送查询词和结果数量
- 没有 api_key 时查询发往 Firecrawl /v1/search
- 配置 tinyfish_api_key 后,TinyFish 会在其 `/usage` 端点保留每次查询与抓取的 URL,按非私密检索层对待
- 配置 deepseek_api_key 后,查询发往 DeepSeek `tools/search`（以及可选的 `tools/fetch`）,隐私面与 DeepSeek 聊天 API 相同
- 启用 `parallel_search_fallback` 后，符合条件的失败或空结果查询会发往 `mcp.parallel.ai`。请求为匿名访问，并使用固定的插件 User-Agent。建议仅在搜索公开主题的配置中启用。

## 开发

```bash
npm install
npm run typecheck
npm test          # 结果解析 / maxResults / HTTP 错误 / keyless Firecrawl 路由
npm run build
```

真实搜索测试:

```bash
node --import tsx tests/real/real-search.mjs
```

## License

MIT
