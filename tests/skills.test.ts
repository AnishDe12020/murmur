import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";

import { installSkills, skillTargets } from "../src/skills/install.js";

describe("skill installer", () => {
  it("installs the murmur skill globally for Claude and Codex", async () => {
    const root = await mkdtemp(join(tmpdir(), "murmur-skills-test-"));
    try {
      const result = await installSkills({
        agents: ["claude", "codex"],
        repoRoot: process.cwd(),
        homeDir: root,
        force: true
      });

      assert.deepEqual(result.map((item) => item.agent), ["claude", "codex"]);
      assert.equal(result[0]?.targetDir, join(root, ".claude/skills/murmur"));
      assert.equal(result[1]?.targetDir, join(root, ".codex/skills/murmur"));

      const claudeSkill = await readFile(join(root, ".claude/skills/murmur/SKILL.md"), "utf8");
      const codexSetupReference = await readFile(join(root, ".codex/skills/murmur/references/setup.md"), "utf8");

      assert.match(claudeSkill, /^---\nname: murmur\n/m);
      assert.match(claudeSkill, /description: .+public X\/Twitter profile/m);
      assert.match(codexSetupReference, /pnpm murmur setup/);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("lists supported global skill targets", () => {
    assert.deepEqual(
      skillTargets().map((target) => [target.id, target.relativeDir]),
      [
        ["claude", ".claude/skills/murmur"],
        ["codex", ".codex/skills/murmur"]
      ]
    );
  });
});

