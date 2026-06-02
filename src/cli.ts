#!/usr/bin/env node
import { analyze, collect, compare, exportProfile, prepare, profileReport, run, type CollectSource } from "./core/pipeline.js";
import { runSetupWizard } from "./config/setup.js";

type CommandHandler = (args: string[]) => Promise<unknown>;

const handlers: Record<string, CommandHandler> = {
  collect: async (args) => {
    const { positionals, flags } = parseArgs(args);
    return collect(required(positionals[0], "handle"), {
      source: collectSource(flag(flags, "source", "apify")),
      inputPath: flag(flags, "input"),
      limit: optionalNumber(flag(flags, "limit"))
    });
  },
  setup: async () => runSetupWizard(),
  prepare: async (args) => prepare(required(parseArgs(args).positionals[0], "handle")),
  analyze: async (args) => {
    const { positionals, flags } = parseArgs(args);
    return analyze(required(positionals[0], "handle"), { model: flag(flags, "model") });
  },
  run: async (args) => {
    const { positionals, flags } = parseArgs(args);
    return run(required(positionals[0], "handle"), {
      source: collectSource(flag(flags, "source", "apify")),
      inputPath: flag(flags, "input"),
      limit: optionalNumber(flag(flags, "limit")),
      model: flag(flags, "model")
    });
  },
  compare: async (args) => (await compare(parseArgs(args).positionals)).markdown,
  report: async (args) => {
    const { positionals, flags } = parseArgs(args);
    return profileReport(required(positionals[0], "handle"), flag(flags, "format", "markdown") as "markdown" | "json");
  },
  export: async (args) => {
    const { positionals, flags } = parseArgs(args);
    return exportProfile(required(positionals[0], "handle"), flag(flags, "format", "json") as "json");
  }
};

export async function main(argv = process.argv.slice(2)): Promise<void> {
  const [command, ...args] = argv;
  if (!command || command === "--help" || command === "-h") {
    printHelp();
    return;
  }
  const handler = handlers[command];
  if (!handler) {
    printHelp();
    process.exitCode = 1;
    return;
  }
  const result = await handler(args);
  if (typeof result === "string") {
    process.stdout.write(result.endsWith("\n") ? result : `${result}\n`);
  } else {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  }
}

function parseArgs(args: string[]): { positionals: string[]; flags: Map<string, string> } {
  const positionals: string[] = [];
  const flags = new Map<string, string>();
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] ?? "";
    if (arg.startsWith("--")) {
      const name = arg.slice(2);
      const next = args[index + 1];
      if (!next || next.startsWith("--")) {
        flags.set(name, "true");
      } else {
        flags.set(name, next);
        index += 1;
      }
    } else {
      positionals.push(arg);
    }
  }
  return { positionals, flags };
}

function flag(flags: Map<string, string>, name: string, fallback?: string): string | undefined {
  return flags.get(name) ?? fallback;
}

function required(value: string | undefined, name: string): string {
  if (!value) throw new Error(`Missing required ${name}`);
  return value;
}

function optionalNumber(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function collectSource(value: string | undefined): CollectSource {
  if (value === "apify" || value === "json" || value === "x") return value;
  throw new Error(`Unsupported --source ${value ?? ""}. Use apify, json, or x.`);
}

function printHelp(): void {
  process.stdout.write(`usage: murmur <command> [options]

commands:
  collect @handle --source apify --input export.json --limit 1000
  collect @handle --source x --limit 100
  setup
  prepare @handle
  analyze @handle --model kimi-k2.6-turbo
  run @handle --source apify --input export.json --limit 1000
  run @handle --source x --limit 100
  compare @handle1 @handle2 @handle3
  report @handle --format markdown
  export @handle --format json
`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  });
}
