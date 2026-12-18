<p align="center">
  <img src="assets/readme/hero.svg" alt="dsh-gemini-multimodal — eyes and ears for DeepSeek Harness" width="100%">
</p>

# dsh-gemini-multimodal

Adds multimodal tools to DeepSeek Harness: image, audio, video, and document understanding, transcription, and image generation, executed through **Gemini** or a local `agy` CLI.

[English](README.md) · [中文](README.zh.md)

## Overview

When a task involves an image, a chart, a voice memo, a video clip, or a PDF, the plugin sends it to Gemini for analysis or transcription and returns text to the main model.

## Two providers (pick one)

| provider | what it needs | when to use |
|---|---|---|
| `gemini_api` | a Gemini API key from **aistudio.google.com** | direct REST call with an API key |
| `antigravity_cli` | local [`agy`](https://antigravity.google) CLI, signed in with your Google account | no API key; uses the `agy` CLI's own authentication |

**Where to get the key (gemini_api):** go to `aistudio.google.com`, sign in with your Google account, then **Get API key** and create a key. API rate limits and quotas are set by Google.

**antigravity_cli setup:** `curl -fsSL https://antigravity.google/cli/install.sh | bash`, then run `agy` once and sign in. No key needed.

## Quick start

```sh
dsh plugin --profile web add dsh-gemini-multimodal
```

Configuration is optional. Without a `provider` entry the plugin uses `antigravity_cli`, which requires `agy` on `PATH`.

```yaml
- id: gemini-multimodal
  name: dsh-gemini-multimodal
  config:
    provider: gemini_api        # optional; default antigravity_cli
    api_key: <your gemini key>  # only for gemini_api
    # output_dir: /path/for/images   # generated images land here (default OS temp)
```

## Tools

| tool | what it does |
|---|---|
| `media_understand` | analyze an image / audio / video / URL (OCR, charts, UI, spoken words) |
| `media_transcribe` | verbatim text of audio/video, timestamps where useful |
| `image_generate` | text prompt → PNG saved locally (subject to the provider's image quota) |
| `read_document` | summarize or answer questions about PDF / Office / text files |

## Security notes (antigravity_cli)

Headless `agy -p` cannot prompt for permissions, so the plugin passes `--dangerously-skip-permissions` by default. That grants the agent full tool access for that run. To change this, set `skip_permissions: false` and add allow-rules in `~/.gemini/antigravity-cli/settings.json` (for example allow `read_file(...)` and deny `shell`). `gemini_api` does not run a local agent with tool permissions.

## Privacy

- `gemini_api`: media is sent inline (base64) to Google's Gemini API — nothing stored by the plugin, key lives in your config only.
- `antigravity_cli`: media is read by the local agent and sent to Google per the agy flow.
- Nothing is logged by this plugin.

## Development

```bash
npm install
npm run typecheck
npm test          # mime mapping / agy args / smoke (no network)
npm run build
```

## License

MIT

