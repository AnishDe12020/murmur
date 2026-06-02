# murmur

`murmur` is a local-first TypeScript/Node CLI for analyzing public X/Twitter profiles from user-supplied exports.

The MVP imports Apify-style JSON/CSV exports, cleans tweets, computes deterministic style and engagement features, and writes JSON/Markdown reports. LLM analysis is provider-based; Kimi is configured through environment variables.

## Setup

```bash
pnpm install
cp .env.example .env
```

## CLI

```bash
pnpm murmur collect @handle --source apify --input path/to/export.json --limit 1000
pnpm murmur prepare @handle
pnpm murmur analyze @handle --model kimi-k2.6-turbo
pnpm murmur run @handle --source apify --input path/to/export.json --limit 1000
pnpm murmur compare @handle1 @handle2 @handle3
pnpm murmur report @handle --format markdown
pnpm murmur export @handle --format json
```

`collect` currently means import a local public-profile export. Direct Apify/X API collection is intentionally left for later adapters.

## Data Layout

```text
data/
  raw/<handle>/tweets.jsonl
  clean/<handle>/tweets.jsonl
  clean/<handle>/tweets.parquet
  reports/<handle>/features.json
  reports/<handle>/analysis.json
  reports/<handle>/report.md
```

Set `MURMUR_DATA_DIR` to use another base directory.

## Tests

```bash
pnpm test
```
