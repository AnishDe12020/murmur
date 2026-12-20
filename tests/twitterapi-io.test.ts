import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";

import { saveConfig } from "../src/config/config.js";
import { collectTwitterApiIoProfile } from "../src/sources/twitterApiIo.js";

describe("twitterapi.io source", () => {
  it("fetches live data.tweets response shape with cursor pagination", async () => {
    const calls: string[] = [];
    const fetchImpl = async (url: string | URL | Request, init?: RequestInit): Promise<Response> => {
      calls.push(String(url));
      assert.equal(init?.headers && (init.headers as Record<string, string>)["X-API-Key"], "test-key");

      if (String(url).includes("cursor=next")) {
        return jsonResponse({
          status: "success",
          code: 0,
          msg: "success",
          data: {
            tweets: [
              {
                id: "2",
                url: "https://x.com/alice/status/2",
                text: "@bob agreed",
                createdAt: "2026-05-02T10:00:00Z",
                likeCount: 1,
                replyCount: 2,
                retweetCount: 3,
                quoteCount: 4,
                viewCount: 5,
                isReply: true,
                author: { userName: "alice" },
                entities: { user_mentions: [{ screen_name: "bob" }] }
              }
            ]
          },
          has_next_page: false,
          next_cursor: ""
        });
      }

      return jsonResponse({
        status: "success",
        code: 0,
        msg: "success",
        data: {
          pin_tweet: {},
          tweets: [
            {
              id: "1",
              twitterUrl: "https://x.com/alice/status/1",
              text: "Build in public #AI https://example.com/a",
              createdAt: "2026-05-01T10:00:00Z",
              likeCount: 5,
              retweetCount: 1,
              replyCount: 0,
              quoteCount: 0,
              viewCount: 100,
              author: { userName: "alice" },
              entities: {
                hashtags: [{ text: "AI" }],
                urls: [{ expanded_url: "https://example.com/a" }]
              }
            }
          ]
        },
        has_next_page: true,
        next_cursor: "next"
      });
    };

    const records = await collectTwitterApiIoProfile("@alice", { apiKey: "test-key", limit: 2, fetchImpl });

    assert.equal(records.length, 2);
    assert.equal(records[0]?.handle, "alice");
    assert.equal(records[0]?.url, "https://x.com/alice/status/1");
    assert.equal(records[0]?.repostCount, 1);
    assert.deepEqual(records[0]?.hashtags, ["AI"]);
    assert.deepEqual(records[0]?.urls, ["https://example.com/a"]);
    assert.equal(records[1]?.isReply, true);
    assert.deepEqual(records[1]?.mentionedUsers, ["bob"]);
    assert.equal(calls.length, 2);
    assert.equal(calls[0]?.includes("userName=alice"), true);
    assert.equal(calls[1]?.includes("cursor=next"), true);
  });

  it("also accepts documented top-level tweets response shape", async () => {
    const fetchImpl = async (): Promise<Response> =>
      jsonResponse({
        status: "success",
        tweets: [{ id: "1", text: "hello", author: { userName: "alice" } }],
        has_next_page: false,
        next_cursor: ""
      });

    const records = await collectTwitterApiIoProfile("alice", { apiKey: "test-key", fetchImpl });

    assert.equal(records.length, 1);
    assert.equal(records[0]?.text, "hello");
  });

  it("handles a retired endpoint before attempting to parse the body", async () => {
    await assert.rejects(collectTwitterApiIoProfile("alice", {
      apiKey: "test-key",
      fetchImpl: async () => new Response("Gone", { status: 410 })
    }), /410.*TWITTERAPI_IO_BASE_URL/);
  });

  it("keeps credentials on the configured base and rejects a looping cursor", async () => {
    let calls = 0;
    const fetchImpl = async (url: string | URL | Request, init?: RequestInit): Promise<Response> => {
      const request = new URL(url instanceof Request ? url.url : url);
      assert.equal(request.origin, "https://read.example");
      assert.equal(request.pathname, "/v1/twitter/user/last_tweets");
      assert.equal(new Headers(init?.headers).get("X-API-Key"), "separate");
      assert.equal(init?.redirect, "error");
      assert.equal(request.searchParams.get("cursor"), calls ? "abc+/=" : null);
      assert.ok(++calls <= 2);
      return jsonResponse({ data: { tweets: [] }, has_next_page: true, next_cursor: "abc+/=" });
    };
    await assert.rejects(collectTwitterApiIoProfile("alice", {
      baseUrl: "https://read.example/v1/",
      apiKey: "separate",
      fetchImpl
    }), /repeated cursor/);
    assert.equal(calls, 2);
  });

  it("reads API key and base URL from murmur config", async () => {
    const root = await mkdtemp(join(tmpdir(), "murmur-twitterapi-config-test-"));
    const previousConfig = process.env.MURMUR_CONFIG_PATH;
    const previousKey = process.env.TWITTERAPI_IO_KEY;
    const previousBaseUrl = process.env.TWITTERAPI_IO_BASE_URL;
    try {
      const path = join(root, "config.json");
      process.env.MURMUR_CONFIG_PATH = path;
      delete process.env.TWITTERAPI_IO_KEY;
      delete process.env.TWITTERAPI_IO_BASE_URL;
      await saveConfig({ twitterApiIo: { apiKey: "config-key", baseUrl: "https://mock.twitterapi.test" } }, path);
      const fetchImpl = async (url: string | URL | Request, init?: RequestInit): Promise<Response> => {
        assert.equal(String(url).startsWith("https://mock.twitterapi.test/"), true);
        assert.equal(init?.headers && (init.headers as Record<string, string>)["X-API-Key"], "config-key");
        return jsonResponse({ status: "success", data: { tweets: [] }, has_next_page: false, next_cursor: "" });
      };

      await collectTwitterApiIoProfile("alice", { fetchImpl });
      await assert.rejects(collectTwitterApiIoProfile("alice", {
        baseUrl: "https://different.example",
        fetchImpl
      }), /explicit apiKey/);
      process.env.TWITTERAPI_IO_BASE_URL = "https://different.example";
      await assert.rejects(collectTwitterApiIoProfile("alice", { fetchImpl }), /API key is missing/);
    } finally {
      if (previousConfig === undefined) delete process.env.MURMUR_CONFIG_PATH;
      else process.env.MURMUR_CONFIG_PATH = previousConfig;
      if (previousKey === undefined) delete process.env.TWITTERAPI_IO_KEY;
      else process.env.TWITTERAPI_IO_KEY = previousKey;
      if (previousBaseUrl === undefined) delete process.env.TWITTERAPI_IO_BASE_URL;
      else process.env.TWITTERAPI_IO_BASE_URL = previousBaseUrl;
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

