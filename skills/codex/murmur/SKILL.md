---
name: murmur
description: Set up and use the local murmur CLI for public X/Twitter profile analysis, including X API, twitterapi.io, or Apify collection, setup wizard guidance, deterministic reports, and agent-safe workflows.
compatibility: Works with Claude Code, Codex, and other Agent Skills clients that load SKILL.md folders. Requires Node.js, pnpm, and access to the murmur repository.
---

# murmur Agent Skill

Use this skill when an agent needs to set up `murmur` or analyze a public X/Twitter profile with the local `murmur` CLI. Keep analysis work in the CLI; do not recreate murmur logic inside the agent.

## Setup

From the repository root:

```bash
pnpm install
pnpm build
pnpm test
pnpm murmur setup
```

Walk the user through the setup wizard in the terminal. Do not ask the user to paste secrets into chat. The official X API credential is the app-only Bearer Token from `console.x.com` under the app's Keys and Tokens page. For more detail, read `references/setup.md`.

## Usage

Run the standalone CLI from the repository root:

```bash
pnpm murmur run @handle --source apify --input path/to/export.json --limit 1000
pnpm murmur run @handle --source x --limit 100
pnpm murmur run @handle --source twitterapi --limit 100
```

Do not reimplement analysis inside the skill. The skill is a thin wrapper around the package.

## Constraints

- Public-profile analysis only.
- No cookie/session scraping.
- No private/protected-profile bypasses.
- Prefer `pnpm murmur setup` over manually editing config files.
