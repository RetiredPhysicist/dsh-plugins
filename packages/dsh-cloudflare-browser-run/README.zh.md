<p align="center">
  <img src="assets/readme/hero.zh.svg" alt="dsh-cloudflare-browser-run —— 给 DeepSeek Harness 的真浏览器能力" width="100%">
</p>

# dsh-cloudflare-browser-run

给 DeepSeek Harness 增加 Cloudflare Browser Run 工具：通过 Cloudflare 的 headless 浏览器获取渲染后的 markdown、截图、PDF，并支持多页爬取。

> 由 [pi-cloudflare-browser-run](https://github.com/RetiredPhysicist/pi-plugins/tree/main/packages/pi-cloudflare-browser-run) 移植。

[English](README.md) · [中文](README.zh.md)

## 功能概述

内置的 `web_fetch` 获取的是原始 HTTP 响应，依赖 JavaScript 渲染正文的页面可能拿不到主要内容。本插件通过 Cloudflare Browser Run 发送请求：

- 公开页面的 **markdown**，包含 SPA/JS 渲染后的内容
- **截图**(PNG)和 **PDF**，保存到本地
- 多页 **爬取**，带状态查询

## 快速开始

```sh
dsh plugin --profile web add dsh-cloudflare-browser-run
```

在 profile/settings 层配置凭据：

```yaml
- id: cloudflare-browser-run
  name: dsh-cloudflare-browser-run
  config:
    cf_api_token: <你的 token>
    cf_account_id: <你的 account id>
```

Token:Cloudflare 控制台 → API Tokens → 模板选 **Browser Rendering: Edit**。
Account id:`dash.cloudflare.com/<ACCOUNT_ID>/...`。

## 工具

| 工具 | 说明 |
|---|---|
| `browse` | 抓取公开 URL → markdown（默认）；`action` 可选 `screenshot` / `pdf` |
| `screenshot` | 页面截图存为 PNG,返回本地路径 |
| `pdf` | 页面渲染为 PDF,返回本地路径 |
| `crawl` | 多页爬取（Browser Run `/crawl`,默认 markdown;小 limit 会等待完成） |
| `crawl_status` | 按 job id 查询/拉取 crawl 结果 |

## 配置

| 键 | 必填 | 说明 |
|---|---|---|
| `cf_api_token` | ✅ | 你的 API token(Browser Rendering:Edit) |
| `cf_account_id` | ✅ | 你的 Cloudflare 账号 ID |
| `cf_api_base` | – | API 地址覆盖 |
| `output_dir` | – | 截图/PDF 输出目录（默认系统临时目录） |

## 隐私

- **只访问公网**：所有 URL 在调用 API 前先检查，localhost、内网 IP、IPv6 字面量和带 userinfo 的 URL 一律拒绝
- token 只存在于你的配置文件——不写日志、不落盘
- 请求使用配置的账号与 token 发往 Cloudflare Browser Run API

## 开发

```bash
npm install
npm run typecheck
npm test          # SSRF 防护 / 配置 / API 调用形状
npm run build
```

真实 API 集成测试（不参与 `npm test`）:

```bash
DSH_TEST_CF_TOKEN=<token> DSH_TEST_CF_ACCOUNT=<account> node --import tsx tests/real/real-cf.mjs
```

## License

MIT
