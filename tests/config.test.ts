import assert from "node:assert/strict";
import { mkdtemp, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";

import { configPath, loadConfig, maskSecret, normalizeServiceBaseUrl, saveConfig } from "../src/config/config.js";

describe("murmur config", () => {
  it("saves and loads credentials from an explicit config path with private permissions", async () => {
    const root = await mkdtemp(join(tmpdir(), "murmur-config-test-"));
    try {
      const path = join(root, "config.json");
      await saveConfig(
        {
          dataDir: "data",
          x: { bearerToken: "x-token", baseUrl: "https://api.x.com" },
          kimi: { apiKey: "kimi-key", baseUrl: "https://kimi.example", model: "kimi-k2.6-turbo" }
        },
        path
      );

      const loaded = await loadConfig(path);
      const mode = (await stat(path)).mode & 0o777;

      assert.equal(loaded.x?.bearerToken, "x-token");
      assert.equal(loaded.kimi?.model, "kimi-k2.6-turbo");
      assert.equal(mode, 0o600);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  it("uses XDG_CONFIG_HOME for the default config path", () => {
    const previous = process.env.XDG_CONFIG_HOME;
    process.env.XDG_CONFIG_HOME = "/tmp/murmur-xdg";
    try {
      assert.equal(configPath(), "/tmp/murmur-xdg/murmur/config.json");
    } finally {
      if (previous === undefined) {
        delete process.env.XDG_CONFIG_HOME;
      } else {
        process.env.XDG_CONFIG_HOME = previous;
      }
    }
  });

  it("masks secrets for display", () => {
    assert.equal(maskSecret(undefined), "not set");
    assert.equal(maskSecret("abcd"), "set");
    assert.equal(maskSecret("1234567890abcdef"), "1234...cdef");
  });

  it("rejects remote plaintext service URLs that would carry credentials", () => {
    assert.equal(normalizeServiceBaseUrl("https://api.x.com", "X API"), "https://api.x.com");
    assert.equal(normalizeServiceBaseUrl("http://localhost:8787/", "local test"), "http://localhost:8787");
    assert.throws(() => normalizeServiceBaseUrl("http://api.x.com", "X API"), /must use https/i);
  });
});
