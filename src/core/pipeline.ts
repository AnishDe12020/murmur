import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

import { cleanTweets, normalizeHandle } from "./clean.js";
import { extractFeatures } from "./features.js";
import type { Features, Tweet } from "./models.js";
import { buildAnalysisMessages, fallbackAnalysis } from "./report.js";
import { KimiProvider } from "../llm/kimi.js";
import { renderCompareMarkdown, renderProfileMarkdown } from "../outputs/markdown.js";
import { importApifyExport } from "../sources/apifyImport.js";
import { importJsonExport } from "../sources/jsonImport.js";
import { collectTwitterApiIoProfile } from "../sources/twitterApiIo.js";
import { collectPublicProfile } from "../sources/xApi.js";
import { readJsonl, writeJsonl } from "../storage/jsonl.js";
import { writeTweetsParquet } from "../storage/parquet.js";
import { StoragePaths } from "../storage/paths.js";

export interface PipelineOptions {
  paths?: StoragePaths;
}

export type CollectSource = "apify" | "json" | "x" | "twitterapi";

export async function collect(
  handle: string,
  options: { source: CollectSource; inputPath?: string; limit?: number; paths?: StoragePaths }
): Promise<Record<string, unknown>> {
  const paths = options.paths ?? await StoragePaths.fromConfig();
  const normalized = normalizeHandle(handle);
  const records = await loadSource(normalized, options);
  const rawPath = paths.rawTweetsPath(normalized);
  await writeJsonl(rawPath, records);
  return { handle: normalized, count: records.length, rawPath };
}

export async function prepare(handle: string, options: PipelineOptions = {}): Promise<{ handle: string; count: number; cleanPath: string; featuresPath: string; features: Features }> {
  const paths = options.paths ?? await StoragePaths.fromConfig();
  const normalized = normalizeHandle(handle);
  const rawRecords = await readJsonl(paths.rawTweetsPath(normalized));
  const tweets = cleanTweets(rawRecords, normalized);
  const features = extractFeatures(tweets);
  const cleanPath = paths.cleanTweetsJsonlPath(normalized);
  await writeJsonl(cleanPath, tweets as unknown as Record<string, unknown>[]);
  await writeTweetsParquet(paths.cleanTweetsParquetPath(normalized), tweets);
  await writeJson(paths.featuresPath(normalized), features as unknown as Record<string, unknown>);
  return { handle: normalized, count: tweets.length, cleanPath, featuresPath: paths.featuresPath(normalized), features };
}

export async function analyze(handle: string, options: { model?: string; paths?: StoragePaths } = {}): Promise<Record<string, unknown>> {
  const paths = options.paths ?? await StoragePaths.fromConfig();
  const normalized = normalizeHandle(handle);
  const features = (await readJson(paths.featuresPath(normalized))) as unknown as Features;
  const tweets = (await readJsonl(paths.cleanTweetsJsonlPath(normalized))) as unknown as Tweet[];
  const messages = buildAnalysisMessages(features, tweets);
  const provider = await KimiProvider.fromConfig(options.model);
  const analysis = provider.isConfigured ? await provider.completeJson(messages.system, messages.user) : fallbackAnalysis(features);
  await writeJson(paths.analysisPath(normalized), analysis);
  await writeFileEnsured(paths.reportMarkdownPath(normalized), renderProfileMarkdown(normalized, features, analysis));
  return { handle: normalized, analysis, reportPath: paths.reportMarkdownPath(normalized) };
}

export async function run(
  handle: string,
  options: { source: CollectSource; inputPath?: string; limit?: number; model?: string; paths?: StoragePaths }
): Promise<Record<string, unknown>> {
  const paths = options.paths ?? await StoragePaths.fromConfig();
  return {
    collect: await collect(handle, { ...options, paths }),
    prepare: await prepare(handle, { paths }),
    analyze: await analyze(handle, { model: options.model, paths })
  };
}

async function loadSource(handle: string, options: { source: CollectSource; inputPath?: string; limit?: number }): Promise<Record<string, unknown>[]> {
  if (options.source === "x") return collectPublicProfile(handle, { limit: options.limit });
  if (options.source === "twitterapi") return collectTwitterApiIoProfile(handle, { limit: options.limit });
  if (!options.inputPath) throw new Error(`--input is required for --source ${options.source}.`);
  if (options.source === "apify") return importApifyExport(options.inputPath, options.limit);
  if (options.source === "json") return importJsonExport(options.inputPath, options.limit);
  throw new Error(`Unsupported source: ${String(options.source)}`);
}

export async function compare(handles: string[], options: PipelineOptions = {}): Promise<Record<string, unknown>> {
  const paths = options.paths ?? await StoragePaths.fromConfig();
  const profiles = [];
  for (const handle of handles) {
    const normalized = normalizeHandle(handle);
    const features = (await readJson(paths.featuresPath(normalized))) as unknown as Features;
    profiles.push({
      handle: normalized,
      totalTweetsAnalyzed: features.totalTweetsAnalyzed,
      averageTweetLength: features.averageTweetLength,
      topHashtags: features.topHashtags.slice(0, 5),
      writingFormatGuesses: features.writingFormatGuesses.slice(0, 8),
      tweetTypeRatio: features.tweetTypeRatio
    });
  }
  return { profiles, markdown: renderCompareMarkdown(profiles) };
}

export async function profileReport(handle: string, format: "markdown" | "json" = "markdown", options: PipelineOptions = {}): Promise<string | Record<string, unknown>> {
  const paths = options.paths ?? await StoragePaths.fromConfig();
  const normalized = normalizeHandle(handle);
  const features = (await readJson(paths.featuresPath(normalized))) as unknown as Features;
  const analysis = await readJson(paths.analysisPath(normalized), {});
  if (format === "json") return { handle: normalized, features, analysis };
  return renderProfileMarkdown(normalized, features, analysis);
}

export async function exportProfile(handle: string, format: "json" = "json", options: PipelineOptions = {}): Promise<Record<string, unknown>> {
  if (format !== "json") throw new Error("Only json export is supported in the MVP.");
  return (await profileReport(handle, "json", options)) as Record<string, unknown>;
}

async function writeJson(path: string, data: Record<string, unknown>): Promise<void> {
  await writeFileEnsured(path, JSON.stringify(data, null, 2));
}

async function readJson(path: string, fallback?: Record<string, unknown>): Promise<Record<string, unknown>> {
  try {
    return JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
  } catch (error) {
    if (fallback !== undefined && error instanceof Error && "code" in error && error.code === "ENOENT") return fallback;
    throw error;
  }
}

async function writeFileEnsured(path: string, content: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content, "utf8");
}
