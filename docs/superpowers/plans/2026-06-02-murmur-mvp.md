# Murmur MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the standalone `murmur` TypeScript/Node package and CLI described in the user brief.

**Architecture:** Create small TypeScript modules for models, imports, cleaning, storage, features, reports, and LLM providers. Keep deterministic behavior covered by tests and make LLM calls optional/configurable.

**Tech Stack:** TypeScript, Node.js, pnpm, Node test runner, JSONL, Parquet, Inquirer prompts.

---

### Task 1: Deterministic Test Surface

**Files:**
- Create: `tests/clean.test.ts`
- Create: `tests/features.test.ts`
- Create: `tests/pipeline.test.ts`

- [ ] Write tests for Apify tweet normalization, deduplication, link/mention/hashtag extraction, and tweet-type classification.
- [ ] Write tests for feature extraction metrics, repeated phrases, linked domains, mentions, and best-performing examples.
- [ ] Write tests for collect/prepare pipeline output files under a temporary data directory.
- [ ] Run `pnpm test` and confirm tests fail because `murmur` is not implemented yet.

### Task 2: Package Scaffold

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: setup wizard config flow
- Create: `README.md`
- Create: `AGENTS.md`
- Create package files under `src/`

- [ ] Add package metadata and CLI entry point.
- [ ] Add environment variable documentation for Kimi.
- [ ] Add agent-facing usage guidance.

### Task 3: Core Implementation

**Files:**
- Create: `src/core/models.ts`
- Create: `src/core/clean.ts`
- Create: `src/core/features.ts`
- Create: `src/core/pipeline.ts`
- Create: `src/storage/*.ts`
- Create: `src/sources/*.ts`
- Create: `src/outputs/*.ts`
- Create: `src/llm/*.ts`

- [ ] Implement dataclass models with `to_dict`.
- [ ] Implement source importers for Apify JSON/CSV and generic JSON.
- [ ] Implement clean/prepare, feature extraction, report composition, and storage writers.
- [ ] Implement Kimi provider behind `LLMProvider`.

### Task 4: CLI and Verification

**Files:**
- Create: `src/cli.ts`

- [ ] Implement `collect`, `prepare`, `analyze`, `run`, `compare`, `report`, and `export`.
- [ ] Run `pnpm test`.
- [ ] Run a sample CLI path against the fixture.
