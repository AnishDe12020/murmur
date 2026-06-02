import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { cleanTweets, normalizeTweetRecord } from "../src/core/clean.js";

describe("cleaning tweets", () => {
  it("normalizes Apify tweet fields and extracts public text signals", () => {
    const raw = {
      id: "123",
      fullText: "  RT @other: Build in public   https://example.com/a #AI @founder ",
      createdAt: "2026-05-30T12:00:00Z",
      url: "https://x.com/alice/status/123",
      likeCount: 9,
      replyCount: 2,
      retweetCount: 3,
      quoteCount: 1,
      viewCount: 100
    };

    const tweet = normalizeTweetRecord(raw, "@alice");

    assert.equal(tweet.id, "123");
    assert.equal(tweet.handle, "alice");
    assert.equal(tweet.text, "RT @other: Build in public https://example.com/a #AI @founder");
    assert.equal(tweet.originalText, raw.fullText);
    assert.deepEqual(tweet.urls, ["https://example.com/a"]);
    assert.deepEqual(tweet.hashtags, ["AI"]);
    assert.deepEqual(tweet.mentionedUsers, ["other", "founder"]);
    assert.equal(tweet.isRetweet, true);
    assert.equal(tweet.likeCount, 9);
    assert.equal(tweet.viewCount, 100);
  });

  it("deduplicates by id and normalized text", () => {
    const records = [
      { id: "1", text: "same text", created_at: "2026-05-01T00:00:00Z" },
      { id: "1", text: "same text", created_at: "2026-05-01T00:00:00Z" },
      { id: "2", text: "same text", created_at: "2026-05-02T00:00:00Z" },
      { id: "3", text: "@bob replying", created_at: "2026-05-03T00:00:00Z", inReplyToTweetId: "9" }
    ];

    const cleaned = cleanTweets(records, "alice");

    assert.deepEqual(cleaned.map((tweet) => tweet.id), ["1", "3"]);
    assert.equal(cleaned[1]?.isReply, true);
  });
});

