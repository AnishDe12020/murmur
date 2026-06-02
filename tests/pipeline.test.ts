import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";

import { collect, prepare } from "../src/core/pipeline.js";
import { StoragePaths } from "../src/storage/paths.js";

describe("pipeline", () => {
  it("writes raw, clean, parquet, and feature outputs", async () => {
    const root = await mkdtemp(join(tmpdir(), "murmur-test-"));
    try {
      const exportPath = join(root, "apify.json");
      await writeFile(
        exportPath,
        JSON.stringify([
          {
            id: "1",
            fullText: "Build in public #AI https://example.com/a",
            createdAt: "2026-05-01T10:00:00Z",
            likeCount: 5
          },
          {
            id: "2",
            text: "@bob agreed",
            created_at: "2026-05-02T10:00:00Z",
            inReplyToTweetId: "1"
          }
        ])
      );
      const paths = new StoragePaths(join(root, "data"));

      await collect("@alice", { source: "apify", inputPath: exportPath, limit: 1000, paths });
      const result = await prepare("@alice", { paths });

      assert.equal(result.features.totalTweetsAnalyzed, 2);
      assert.equal(await exists(join(root, "data/raw/alice/tweets.jsonl")), true);
      assert.equal(await exists(join(root, "data/clean/alice/tweets.jsonl")), true);
      assert.equal(await exists(join(root, "data/clean/alice/tweets.parquet")), true);
      assert.equal(await exists(join(root, "data/reports/alice/features.json")), true);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});

async function exists(path: string): Promise<boolean> {
  try {
    await import("node:fs/promises").then(({ access }) => access(path));
    return true;
  } catch {
    return false;
  }
}
