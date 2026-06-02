import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { extractFeatures } from "../src/core/features.js";
import type { Tweet } from "../src/core/models.js";

describe("feature extraction", () => {
  it("summarizes style and engagement", () => {
    const tweets: Tweet[] = [
      {
        id: "1",
        handle: "alice",
        text: "Build in public. Build in public. #AI https://example.com/a",
        createdAt: "2026-05-01T10:00:00Z",
        likeCount: 20,
        repostCount: 3,
        hashtags: ["AI"],
        urls: ["https://example.com/a"],
        replyCount: 0,
        quoteCount: 0,
        isReply: false,
        isQuote: false,
        isRetweet: false,
        mentionedUsers: [],
        mediaCount: 0,
        raw: {}
      },
      {
        id: "2",
        handle: "alice",
        text: "@bob this is a useful reply",
        createdAt: "2026-05-02T11:00:00Z",
        replyCount: 1,
        isReply: true,
        mentionedUsers: ["bob"],
        likeCount: 0,
        repostCount: 0,
        quoteCount: 0,
        isQuote: false,
        isRetweet: false,
        hashtags: [],
        urls: [],
        mediaCount: 0,
        raw: {}
      },
      {
        id: "3",
        handle: "alice",
        text: "hot take: small teams win because taste compounds",
        createdAt: "2026-05-03T12:00:00Z",
        likeCount: 4,
        replyCount: 0,
        repostCount: 0,
        quoteCount: 0,
        isReply: false,
        isQuote: false,
        isRetweet: false,
        mentionedUsers: [],
        hashtags: [],
        urls: [],
        mediaCount: 0,
        raw: {}
      }
    ];

    const features = extractFeatures(tweets);

    assert.equal(features.totalTweetsAnalyzed, 3);
    assert.deepEqual(features.dateRange, { start: "2026-05-01T10:00:00Z", end: "2026-05-03T12:00:00Z" });
    assert.deepEqual(features.tweetTypeCounts, { original: 2, reply: 1, quote: 0, repost: 0 });
    assert.equal(features.tweetTypeRatio.reply, 1 / 3);
    assert.deepEqual(features.topHashtags[0], { value: "AI", count: 1 });
    assert.deepEqual(features.topMentions[0], { value: "bob", count: 1 });
    assert.deepEqual(features.topLinkedDomains[0], { value: "example.com", count: 1 });
    assert.equal(features.topRepeatedPhrases.some((item) => item.value === "build in public"), true);
    assert.equal(features.bestPerformingTweetExamples[0]?.id, "1");
    assert.equal(features.writingFormatGuesses.includes("hot take"), true);
  });
});

