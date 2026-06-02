# Agent Notes

- Product/package name is `murmur`.
- Keep the core as a standalone TypeScript/Node package and CLI. Do not turn it into only a Codex/Claude skill.
- Public-profile analysis only. Do not add auth-wall bypasses or private/protected-content scraping.
- Keep raw data separate from clean data and reports.
- Keep LLM providers pluggable. Kimi is one provider configured with `.env`.
- Prefer deterministic feature extraction before sending compact representative examples to an LLM.
