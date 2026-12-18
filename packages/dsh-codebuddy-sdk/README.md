<p align="center">
  <img src="assets/readme/hero.svg" alt="dsh-codebuddy-sdk — CodeBuddy as a DeepSeek Harness LLM provider" width="100%">
</p>

# dsh-codebuddy-sdk

Registers **CodeBuddy** (Tencent Agent SDK) as an LLM provider adapter for DeepSeek Harness (`ctx.llm`). The adapter runs a CodeBuddy model while the Harness keeps its own tools, session, and UI.

> Port of [pi-codebuddy-sdk](https://github.com/RetiredPhysicist/pi-plugins/tree/main/packages/pi-codebuddy-sdk).

[English](README.md) · [中文](README.zh.md)

## What it does

- Advertises the CLI's model catalog on the `codebuddy` provider route, with a built-in fallback entry when discovery fails
- Streams text, reasoning, and tool calls into the Harness `StreamChunk` protocol
- Bridges Harness tools to CodeBuddy through an in-process SDK MCP server, so the Harness still executes every tool
- Re-imports the Harness history into a CodeBuddy session file and resumes it per step, which is what makes multi-turn context survive the per-step CLI lifetime
- Reaps the CLI child process on every completion path, including model discovery and aborts

## Quick start

```sh
dsh plugin add dsh-codebuddy-sdk
```

Requires the `codebuddy` CLI on `PATH` and signed in (`codebuddy` works standalone). Pass `--profile <name>` to target a profile other than the default.

```yaml
- id: codebuddy
  name: dsh-codebuddy-sdk
  config:
    provider: codebuddy            # provider route (default codebuddy)
    model: hy3-preview-agent-ioa   # default model id; omitted: built-in fallback hy3-preview-agent-ioa
    # pathToCodebuddyCode: /opt/homebrew/bin/codebuddy
    # permissionMode: bypassPermissions
```

Pick the model with the Harness model selector; `<provider>/<id>` (default `codebuddy/<id>`) routes through this adapter.

## Configuration

| key | default | meaning |
|---|---|---|
| `provider` | `codebuddy` | provider route registered with `ctx.llm` |
| `model` | `hy3-preview-agent-ioa` | model id sent when the request names none |
| `pathToCodebuddyCode` | `PATH` lookup | explicit CLI path |
| `cwd` | process cwd | working directory for the CLI |
| `permissionMode` | `bypassPermissions` | CLI permission mode; the Harness owns tool approval |
| `contextWindow` | estimated | context window override for every model |
| `maxTokens` | estimated | output cap override for every model |

## Privacy

The plugin starts the local `codebuddy` CLI; requests to the model provider go through the CLI's own connection and authentication. The plugin does not read or store credentials. Tool arguments and results pass between the Harness and the CLI over the local control protocol.

## Development

```bash
npm install
npm run typecheck
npm run test:ci            # unit tests, no CLI or credentials needed
npm run build
```

## License

MIT
