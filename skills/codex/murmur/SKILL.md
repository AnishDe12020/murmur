# murmur Codex Skill

Use this skill when an agent needs to analyze a public X/Twitter profile with the local `murmur` CLI.

## Usage

Run the standalone CLI from the repository root:

```bash
pnpm murmur run @handle --source apify --input path/to/export.json --limit 1000
```

Do not reimplement analysis inside the skill. The skill is a thin wrapper around the package.
