import { confirm, input, password } from "@inquirer/prompts";
import pc from "picocolors";

import { configPath, loadConfig, maskSecret, mergeConfig, normalizeServiceBaseUrl, saveConfig, type MurmurConfig } from "./config.js";

export async function runSetupWizard(): Promise<Record<string, unknown>> {
  const path = configPath();
  const existing = await loadConfig(path);

  process.stdout.write(`${pc.bold("murmur setup")}\n${pc.dim(`Config file: ${path}`)}\n\n`);

  const dataDir = await input({
    message: "Where should murmur store data?",
    default: existing.dataDir ?? "data"
  });

  const configureX = await confirm({
    message: `Configure official X API Bearer Token? (${maskSecret(existing.x?.bearerToken)})`,
    default: !existing.x?.bearerToken
  });

  const configureTwitterApiIo = await confirm({
    message: `Configure twitterapi.io API key? (${maskSecret(existing.twitterApiIo?.apiKey)})`,
    default: !existing.twitterApiIo?.apiKey
  });

  const configureKimi = await confirm({
    message: `Configure Kimi LLM provider? (${maskSecret(existing.kimi?.apiKey)})`,
    default: !existing.kimi?.apiKey
  });

  const updates: MurmurConfig = { dataDir };

  if (configureX) {
    const bearerToken = await password({
      message: "X API Bearer Token",
      mask: "*",
      validate: (value) => Boolean(value.trim()) || "Paste the app-only Bearer Token from console.x.com."
    });
    const baseUrl = await input({
      message: "X API base URL",
      default: existing.x?.baseUrl ?? "https://api.x.com",
      validate: (value) => {
        try {
          normalizeServiceBaseUrl(value, "X API");
          return true;
        } catch (error) {
          return error instanceof Error ? error.message : "Enter a valid HTTPS URL.";
        }
      }
    });
    updates.x = { bearerToken: bearerToken.trim(), baseUrl: normalizeServiceBaseUrl(baseUrl.trim(), "X API") };
  }

  if (configureTwitterApiIo) {
    const apiKey = await password({
      message: "twitterapi.io API key",
      mask: "*",
      validate: (value) => Boolean(value.trim()) || "Paste your twitterapi.io API key."
    });
    const baseUrl = await input({
      message: "twitterapi.io base URL",
      default: existing.twitterApiIo?.baseUrl ?? "https://api.twitterapi.io",
      validate: (value) => {
        try {
          normalizeServiceBaseUrl(value, "twitterapi.io");
          return true;
        } catch (error) {
          return error instanceof Error ? error.message : "Enter a valid HTTPS URL.";
        }
      }
    });
    updates.twitterApiIo = { apiKey: apiKey.trim(), baseUrl: normalizeServiceBaseUrl(baseUrl.trim(), "twitterapi.io") };
  }

  if (configureKimi) {
    const apiKey = await password({
      message: "Kimi API key",
      mask: "*",
      validate: (value) => Boolean(value.trim()) || "Paste your Kimi API key."
    });
    const baseUrl = await input({
      message: "Kimi base URL",
      default: existing.kimi?.baseUrl ?? "",
      validate: (value) => {
        try {
          normalizeServiceBaseUrl(value, "Kimi");
          return true;
        } catch (error) {
          return error instanceof Error ? error.message : "Enter a valid HTTPS URL.";
        }
      }
    });
    const model = await input({
      message: "Kimi model",
      default: existing.kimi?.model ?? "kimi-k2.6-turbo"
    });
    updates.kimi = { apiKey: apiKey.trim(), baseUrl: normalizeServiceBaseUrl(baseUrl.trim(), "Kimi"), model: model.trim() };
  }

  const next = mergeConfig(existing, updates);
  await saveConfig(next, path);

  process.stdout.write(`\n${pc.green("Saved")} ${path}\n`);
  process.stdout.write(`${pc.dim("Permissions set to 0600. Env vars still override config for CI/scripting.")}\n`);

  return {
    configPath: path,
    dataDir: next.dataDir,
    xBearerToken: maskSecret(next.x?.bearerToken),
    twitterApiIoKey: maskSecret(next.twitterApiIo?.apiKey),
    kimiApiKey: maskSecret(next.kimi?.apiKey)
  };
}
