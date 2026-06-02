import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";

import parquet from "parquetjs-lite";

import type { Tweet } from "../core/models.js";

const { ParquetSchema, ParquetWriter } = parquet;

export async function writeTweetsParquet(path: string, tweets: Tweet[]): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const schema = new ParquetSchema({
    id: { type: "UTF8" },
    handle: { type: "UTF8" },
    text: { type: "UTF8" },
    createdAt: { type: "UTF8", optional: true },
    url: { type: "UTF8", optional: true },
    likeCount: { type: "INT64" },
    replyCount: { type: "INT64" },
    repostCount: { type: "INT64" },
    quoteCount: { type: "INT64" },
    viewCount: { type: "INT64", optional: true },
    isReply: { type: "BOOLEAN" },
    isQuote: { type: "BOOLEAN" },
    isRetweet: { type: "BOOLEAN" },
    mentionedUsers: { type: "UTF8" },
    hashtags: { type: "UTF8" },
    urls: { type: "UTF8" },
    mediaCount: { type: "INT64" }
  });
  const writer = await ParquetWriter.openFile(schema, path);
  try {
    for (const tweet of tweets) {
      await writer.appendRow({
        id: tweet.id,
        handle: tweet.handle,
        text: tweet.text,
        createdAt: tweet.createdAt,
        url: tweet.url,
        likeCount: tweet.likeCount,
        replyCount: tweet.replyCount,
        repostCount: tweet.repostCount,
        quoteCount: tweet.quoteCount,
        viewCount: tweet.viewCount,
        isReply: tweet.isReply,
        isQuote: tweet.isQuote,
        isRetweet: tweet.isRetweet,
        mentionedUsers: JSON.stringify(tweet.mentionedUsers),
        hashtags: JSON.stringify(tweet.hashtags),
        urls: JSON.stringify(tweet.urls),
        mediaCount: tweet.mediaCount
      });
    }
  } finally {
    await writer.close();
  }
}

