import { chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

export interface MurmurConfig {
  dataDir?: string;
  x?: {
    bearerToken?: string;
    baseUrl?: string;
  };
  twitterApiIo?: {
    apiKey?: string;
    baseUrl?: string;
  };
  kimi?: {
    apiKey?: string;
    baseUrl?: string;
    model?: string;
  };
}

export function configPath(): string {
  if (process.env.MURMUR_CONFIG_PATH) return process.env.MURMUR_CONFIG_PATH;
  const root = process.env.XDG_CONFIG_HOME ?? join(homedir(), ".config");
  return join(root, "murmur", "config.json");
}

export async function loadConfig(path = configPath()): Promise<MurmurConfig> {
  try {
    return JSON.parse(await readFile(path, "utf8")) as MurmurConfig;
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return {};
    throw error;
  }
}

export async function saveConfig(config: MurmurConfig, path = configPath()): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(config, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
  await chmod(path, 0o600);
}

export async function resolvedConfig(): Promise<Required<MurmurConfig>> {
  const fileConfig = await loadConfig();
  const savedBase = fileConfig.twitterApiIo?.baseUrl ?? "https://api.twitterapi.io";
  const override = process.env.TWITTERAPI_IO_BASE_URL;
  // Never pair a different host with credentials saved by the setup wizard.
  const useSavedKey = !override || sameOrigin(override, savedBase);
  return {
    dataDir: process.env.MURMUR_DATA_DIR ?? fileConfig.dataDir ?? "data",
    x: {
      bearerToken: process.env.X_BEARER_TOKEN ?? fileConfig.x?.bearerToken,
      baseUrl: process.env.X_API_BASE_URL ?? fileConfig.x?.baseUrl ?? "https://api.x.com"
    },
    twitterApiIo: {
      apiKey: process.env.TWITTERAPI_IO_KEY ?? (useSavedKey ? fileConfig.twitterApiIo?.apiKey : undefined),
      baseUrl: override ?? savedBase
    },
    kimi: {
      apiKey: process.env.KIMI_API_KEY ?? fileConfig.kimi?.apiKey,
      baseUrl: process.env.KIMI_BASE_URL ?? fileConfig.kimi?.baseUrl,
      model: process.env.KIMI_MODEL ?? fileConfig.kimi?.model ?? "kimi-k2.6-turbo"
    }
  };
}

export function mergeConfig(existing: MurmurConfig, updates: MurmurConfig): MurmurConfig {
  return {
    ...existing,
    ...updates,
    x: { ...existing.x, ...updates.x },
    twitterApiIo: { ...existing.twitterApiIo, ...updates.twitterApiIo },
    kimi: { ...existing.kimi, ...updates.kimi }
  };
}

export function maskSecret(value: string | undefined): string {
  if (!value) return "not set";
  if (value.length < 8) return "set";
  return `${value.slice(0, 4)}...${value.slice(-4)}`;
}

function sameOrigin(a: string, b: string): boolean {
  try {
    return new URL(a).origin === new URL(b).origin;
  } catch {
    return false;
  }
}

export function normalizeServiceBaseUrl(value: string, label: string): string {
  const url = new URL(value);
  const isLocalHttp = url.protocol === "http:" && ["localhost", "127.0.0.1", "::1"].includes(url.hostname);
  if (url.protocol !== "https:" && !isLocalHttp) {
    throw new Error(`${label} base URL must use https unless it points at localhost.`);
  }
  return url.toString().replace(/\/$/, "");
}
