import { join } from "node:path";

import { resolvedConfig } from "../config/config.js";

export class StoragePaths {
  constructor(public readonly baseDir = process.env.MURMUR_DATA_DIR ?? "data") {}

  static fromEnv(): StoragePaths {
    return new StoragePaths(process.env.MURMUR_DATA_DIR ?? "data");
  }

  static async fromConfig(): Promise<StoragePaths> {
    const config = await resolvedConfig();
    return new StoragePaths(config.dataDir);
  }

  rawTweetsPath(handle: string): string {
    return join(this.baseDir, "raw", handle, "tweets.jsonl");
  }

  cleanTweetsJsonlPath(handle: string): string {
    return join(this.baseDir, "clean", handle, "tweets.jsonl");
  }

  cleanTweetsParquetPath(handle: string): string {
    return join(this.baseDir, "clean", handle, "tweets.parquet");
  }

  featuresPath(handle: string): string {
    return join(this.baseDir, "reports", handle, "features.json");
  }

  analysisPath(handle: string): string {
    return join(this.baseDir, "reports", handle, "analysis.json");
  }

  reportMarkdownPath(handle: string): string {
    return join(this.baseDir, "reports", handle, "report.md");
  }
}
