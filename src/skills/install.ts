import { cp, mkdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";

export type SkillAgent = "claude" | "codex";

export interface SkillTarget {
  id: SkillAgent;
  label: string;
  relativeDir: string;
}

export interface InstallSkillsOptions {
  agents: SkillAgent[];
  repoRoot?: string;
  homeDir?: string;
  force?: boolean;
}

export interface InstallResult {
  agent: SkillAgent;
  targetDir: string;
}

export function skillTargets(): SkillTarget[] {
  return [
    {
      id: "claude",
      label: "Claude Code",
      relativeDir: ".claude/skills/murmur"
    },
    {
      id: "codex",
      label: "Codex",
      relativeDir: ".codex/skills/murmur"
    }
  ];
}

export async function installSkills(options: InstallSkillsOptions): Promise<InstallResult[]> {
  const repoRoot = resolve(options.repoRoot ?? process.cwd());
  const homeDir = options.homeDir ?? homedir();
  const sourceDir = options.repoRoot ? join(repoRoot, "skills", "codex", "murmur") : bundledSkillSourceDir();
  const targets = skillTargets().filter((target) => options.agents.includes(target.id));
  const results: InstallResult[] = [];

  for (const target of targets) {
    const targetDir = join(homeDir, target.relativeDir);
    await mkdir(join(targetDir, ".."), { recursive: true });
    if (options.force) {
      await rm(targetDir, { recursive: true, force: true });
    }
    await cp(sourceDir, targetDir, {
      recursive: true,
      force: Boolean(options.force),
      errorOnExist: !options.force
    });
    results.push({ agent: target.id, targetDir });
  }

  return results;
}

function bundledSkillSourceDir(): string {
  const currentDir = dirname(fileURLToPath(import.meta.url));
  if (currentDir.endsWith(`${join("dist", "skills")}`)) {
    return resolve(currentDir, "..", "..", "skills", "codex", "murmur");
  }
  return resolve(currentDir, "..", "..", "skills", "codex", "murmur");
}

export function parseAgents(value: string | undefined): SkillAgent[] | undefined {
  if (!value) return undefined;
  const agents = value
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  for (const agent of agents) {
    if (agent !== "claude" && agent !== "codex") {
      throw new Error(`Unsupported agent "${agent}". Use claude,codex.`);
    }
  }
  return agents as SkillAgent[];
}
