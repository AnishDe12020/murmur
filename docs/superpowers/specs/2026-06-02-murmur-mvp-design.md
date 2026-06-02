# Murmur MVP Design

Murmur is a local-first TypeScript/Node CLI for public X/Twitter profile analysis. The core engine is a standalone package named `murmur`, with CLI commands and thin future adapters able to call the same pipeline.

## Scope

The MVP imports public-profile tweet exports or collects public profile timelines through the X API, cleans and normalizes tweets, computes deterministic style and engagement features, optionally runs an LLM provider, and writes Markdown/JSON reports. Direct Apify API collection is out of scope for the MVP; `collect` imports a local Apify JSON/CSV export or uses X app-only Bearer auth configured through the setup wizard.

## Architecture

The package is split into focused modules:

- `core`: typed models, cleaning, feature extraction, report composition, and pipeline orchestration.
- `sources`: import adapters for Apify and generic JSON files, plus an X API placeholder.
- `storage`: path layout, JSONL, DuckDB, and Parquet writing.
- `llm`: provider interface and configurable Kimi provider.
- `outputs`: Markdown and JSON report/export helpers.
- `skills/codex/murmur`: thin Codex skill wrapper that shells out to the CLI.

## Data Flow

`collect` reads an export or pages through the X API user timeline endpoint and stores raw JSONL. `prepare` normalizes/deduplicates tweets, writes clean JSONL and Parquet, and computes `features.json`. `analyze` builds a compact LLM prompt from features and representative tweets and writes `analysis.json` plus a Markdown report. `run` executes collect, prepare, and analyze in sequence. `compare`, `report`, and `export` read stored outputs.

## Constraints

Murmur only supports public-profile data supplied by the user or future compliant APIs. Secrets stay in `.env`, never source code. Raw data remains separate from clean and report data. Kimi is implemented behind `LLMProvider` with configurable base URL, model, and API key.
