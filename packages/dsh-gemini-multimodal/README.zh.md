# dsh-gemini-multimodal

给 DeepSeek Harness 增加多模态工具：图片、音频、视频与文档理解，转录，以及图片生成，由 **Gemini** 或本地 `agy` CLI 执行。

## 功能概述

任务涉及图片、图表、语音、视频片段或 PDF 时，插件把内容发给 Gemini 做分析或转录，再把文本返回给主模型。

## 两种 provider（选一个）

| provider | 需要什么 | 什么时候用 |
|---|---|---|
| `gemini_api` | **aistudio.google.com** 申请的 Gemini API key | 直接 REST 调用，使用 API key |
| `antigravity_cli` | 本地 [`agy`](https://antigravity.google) CLI，用 Google 账号登录 | 不需要 API key；使用 `agy` CLI 自身的认证 |

**获取 key（gemini_api）：** 打开 `aistudio.google.com`，用 Google 账号登录，在 **Get API key** 中创建 key。API 的速率限制和配额由 Google 设定。

**antigravity_cli 配置：** 运行 `curl -fsSL https://antigravity.google/cli/install.sh | bash`，再运行一次 `agy` 并登录，不需要 API key。

## 快速开始

```sh
dsh plugin --profile web add dsh-gemini-multimodal
```

配置可以省略。未设置 `provider` 时插件使用 `antigravity_cli`，需要 `agy` 在 `PATH` 上。

```yaml
- id: gemini-multimodal
  name: dsh-gemini-multimodal
  config:
    provider: gemini_api        # 可省略；默认 antigravity_cli
    api_key: <你的 gemini key>  # 仅 gemini_api 需要
    # output_dir: /图片输出目录  # 生成图存放处（默认系统临时目录）
```

## 工具

| 工具 | 作用 |
|---|---|
| `media_understand` | 分析图片/音频/视频/URL（OCR、图表、界面、语音内容） |
| `media_transcribe` | 音频/视频逐字转录（带时间戳） |
| `image_generate` | 文本 → PNG 存本地（受所用后端的图片配额限制） |
| `read_document` | 总结/问答 PDF、Office、文本文件 |

## 安全说明(antigravity_cli)

headless `agy -p` 无法弹窗审批，插件默认带 `--dangerously-skip-permissions`，该次运行 agent 拥有完整工具权限。要修改时设 `skip_permissions: false`，并在 `~/.gemini/antigravity-cli/settings.json` 加 allow 规则（例如允许 `read_file(...)`、拒绝 `shell`）。`gemini_api` 不启动本地 agent，不涉及这类工具权限。

## 隐私

- `gemini_api`:媒体以 base64 内联发给 Google Gemini API——插件不落盘，key 只在你配置文件里。
- `antigravity_cli`:媒体由本地 agent 读取，按 agy 流程发给 Google。
- 本插件不写任何日志。

## 开发

```bash
npm install
npm run typecheck
npm test          # mime 映射 / agy 参数 / smoke（无网络）
npm run build
```

## License

MIT
