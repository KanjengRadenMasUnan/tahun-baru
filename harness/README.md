# Harness: Cline + Nemotron 3 Ultra

## Install
Copy everything in this zip into the project root. If `AGENTS.md`, `.clinerules/` or `.clineignore` already exist, merge instead of overwriting.
Add `.agent/` to `.gitignore`. Python 3.8+ is needed for `verify.py`.

## Cline model settings (provider: OpenAI Compatible)
- Base URL: https://integrate.api.nvidia.com/v1
- Model ID: nvidia/nemotron-3-ultra-550b-a55b  (self-hosted: your served name, e.g. nvidia/nemotron-3-ultra)
- Context window: 262144 (model supports up to 1M)
- Max output tokens: 32768
- Temperature: 0.6 (the model card examples use 1.0)
- Image support: off

## Self-hosted server
Start with `--tool-call-parser qwen3_coder` and `--reasoning-parser nemotron_v3` (vLLM).
NVIDIA advises `chat_template_kwargs: {"force_nonempty_content": true}` for coding agents.

## Auto-approve
Keep file edits, commands, web access and MCP on manual approval. `.clineignore` and these rules are guidance, not a sandbox.

## Use
/setup-project.md once, then /feature.md, /fix-bug.md, /review.md, /handoff.md.
