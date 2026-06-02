# Agent Notes

- Product/package name is `murmur`.
- Keep the core as a standalone TypeScript/Node package and CLI. Do not turn it into only a Codex/Claude skill.
- Public-profile analysis only. Do not add auth-wall bypasses or private/protected-content scraping.
- X API collection uses app-only Bearer auth for read-only public timelines only. Prefer the `pnpm murmur setup` wizard; env vars are overrides for CI/scripting.
- twitterapi.io collection uses `TWITTERAPI_IO_KEY` or setup-wizard config and must support both top-level `tweets` and live `data.tweets` response shapes.
- A Codex-compatible skill lives at `skills/codex/murmur`; keep it as a thin wrapper around `pnpm murmur ...`.
- Keep raw data separate from clean data and reports.
- Keep LLM providers pluggable. Kimi is one provider configured with `.env`.
- Prefer deterministic feature extraction before sending compact representative examples to an LLM.
