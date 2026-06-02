import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";

import { saveConfig } from "../src/config/config.js";
import { collectPublicProfile } from "../src/sources/xApi.js";

describe("X API source", () => {
  it("fetches a public profile timeline with bearer auth and pagination", async () => {
    const calls: string[] = [];
    const fetchImpl = async (url: string | URL, init?: RequestInit): Promise<Response> => {
      calls.push(String(url));
      assert.equal(init?.headers && (init.headers as Record<string, string>).Authorization, "Bearer test-token");

      if (String(url).startsWith("https://api.x.com/2/users/by/username/alice")) {
        return jsonResponse({
          data: {
            id: "42",
            username: "alice",
            name: "Alice",
            protected: false,
            public_metrics: { followers_count: 100, following_count: 50 }
          }
        });
      }

      if (String(url).includes("pagination_token=next-page")) {
        return jsonResponse({
          data: [
            {
              id: "2",
              text: "@bob agreed",
              created_at: "2026-05-02T10:00:00Z",
              in_reply_to_user_id: "7",
              public_metrics: { like_count: 1, reply_count: 2, retweet_count: 3, quote_count: 4 },
              entities: { mentions: [{ username: "bob" }] }
            }
          ],
          meta: {}
        });
      }

      return jsonResponse({
        data: [
          {
            id: "1",
            text: "Build in public #AI https://example.com/a",
            created_at: "2026-05-01T10:00:00Z",
            public_metrics: { like_count: 5, reply_count: 0, retweet_count: 1, quote_count: 0 },
            entities: {
              hashtags: [{ tag: "AI" }],
              urls: [{ expanded_url: "https://example.com/a" }]
            }
          }
        ],
        meta: { next_token: "next-page" }
      });
    };

    const records = await collectPublicProfile("@alice", { bearerToken: "test-token", limit: 10, fetchImpl });

    assert.equal(records.length, 2);
    assert.equal(records[0]?.handle, "alice");
    assert.equal(records[0]?.likeCount, 5);
    assert.equal(records[0]?.repostCount, 1);
    assert.equal(records[0]?.url, "https://x.com/alice/status/1");
    assert.deepEqual(records[0]?.hashtags, ["AI"]);
    assert.deepEqual(records[0]?.urls, ["https://example.com/a"]);
    assert.equal(records[1]?.isReply, true);
    assert.equal(calls.length, 3);
    assert.equal(calls[1]?.includes("max_results=10"), true);
    assert.equal(calls[2]?.includes("pagination_token=next-page"), true);
  });

  it("refuses protected profiles", async () => {
    const fetchImpl = async (): Promise<Response> =>
      jsonResponse({ data: { id: "42", username: "alice", protected: true } });

    await assert.rejects(
      () => collectPublicProfile("alice", { bearerToken: "test-token", fetchImpl }),
      /protected profile/i
    );
  });

  it("reads bearer token and base URL from murmur config", async () => {
    const root = await mkdtemp(join(tmpdir(), "murmur-xapi-config-test-"));
    const previousConfig = process.env.MURMUR_CONFIG_PATH;
    const previousBearer = process.env.X_BEARER_TOKEN;
    const previousBaseUrl = process.env.X_API_BASE_URL;
    try {
      const path = join(root, "config.json");
      process.env.MURMUR_CONFIG_PATH = path;
      delete process.env.X_BEARER_TOKEN;
      delete process.env.X_API_BASE_URL;
      await saveConfig({ x: { bearerToken: "config-token", baseUrl: "https://mock.x.test" } }, path);

      const fetchImpl = async (url: string | URL, init?: RequestInit): Promise<Response> => {
        assert.equal(String(url).startsWith("https://mock.x.test/"), true);
        assert.equal(init?.headers && (init.headers as Record<string, string>).Authorization, "Bearer config-token");
        if (String(url).includes("/users/by/username/alice")) {
          return jsonResponse({ data: { id: "42", username: "alice", protected: false } });
        }
        return jsonResponse({ data: [], meta: {} });
      };

      await collectPublicProfile("alice", { fetchImpl });
    } finally {
      if (previousConfig === undefined) delete process.env.MURMUR_CONFIG_PATH;
      else process.env.MURMUR_CONFIG_PATH = previousConfig;
      if (previousBearer === undefined) delete process.env.X_BEARER_TOKEN;
      else process.env.X_BEARER_TOKEN = previousBearer;
      if (previousBaseUrl === undefined) delete process.env.X_API_BASE_URL;
      else process.env.X_API_BASE_URL = previousBaseUrl;
      await rm(root, { recursive: true, force: true });
    }
  });
});

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}
