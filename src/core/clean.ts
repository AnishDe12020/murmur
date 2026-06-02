import { createHash } from "node:crypto";

import type { RawRecord, Tweet } from "./models.js";

const mentionRe = /@([A-Za-z0-9_]{1,15})/g;
const hashtagRe = /#([A-Za-z0-9_]+)/g;
const urlRe = /https?:\/\/[^\s<>"]+/g;

export function normalizeHandle(handle: string): string {
  return handle.trim().replace(/^@/, "").toLowerCase();
}

export function normalizeText(text: unknown): string {
  if (text == null) return "";
  return String(text).replace(/\s+/g, " ").trim();
}

export function normalizeTweetRecord(raw: RawRecord, handle: string): Tweet {
  const originalText = first(raw, ["fullText", "full_text", "text", "tweetText", "body"]) ?? "";
  const text = normalizeText(originalText);
  const id = String(first(raw, ["id", "id_str", "tweet_id", "tweetId"]) ?? stableId(text, raw));
  const urls = unique([...text.matchAll(urlRe)].map(([url]) => stripUrl(url)));

  return {
    id,
    handle: normalizeHandle(String(first(raw, ["handle", "username", "screenName"]) ?? handle)),
    text,
    createdAt: asString(first(raw, ["created_at", "createdAt", "timestamp", "time"])),
    url: asString(first(raw, ["url", "tweetUrl", "twitterUrl"])),
    likeCount: asInt(first(raw, ["like_count", "likeCount", "favorite_count", "favorites", "likes"])),
    replyCount: asInt(first(raw, ["reply_count", "replyCount", "replies"])),
    repostCount: asInt(first(raw, ["repost_count", "retweetCount", "retweets", "reposts"])),
    quoteCount: asInt(first(raw, ["quote_count", "quoteCount", "quotes"])),
    viewCount: asOptionalInt(first(raw, ["view_count", "viewCount", "views"])),
    isReply:
      asBool(first(raw, ["is_reply", "isReply"])) ||
      Boolean(first(raw, ["inReplyToTweetId", "in_reply_to_status_id"])) ||
      text.startsWith("@"),
    isQuote: asBool(first(raw, ["is_quote", "isQuote"])) || Boolean(first(raw, ["quotedTweet", "quoted_tweet"])),
    isRetweet: asBool(first(raw, ["is_retweet", "isRetweet", "isRepost"])) || text.startsWith("RT @"),
    mentionedUsers: unique([...text.matchAll(mentionRe)].map((match) => match[1] ?? "")),
    hashtags: unique([...text.matchAll(hashtagRe)].map((match) => match[1] ?? "")),
    urls,
    mediaCount: mediaCount(raw),
    originalText: String(originalText),
    raw
  };
}

export function cleanTweets(records: RawRecord[], handle: string): Tweet[] {
  const seenIds = new Set<string>();
  const seenTexts = new Set<string>();
  const tweets: Tweet[] = [];

  for (const record of records) {
    const tweet = normalizeTweetRecord(record, handle);
    const textKey = tweet.text.toLowerCase();
    if (!tweet.text || seenIds.has(tweet.id) || seenTexts.has(textKey)) continue;
    seenIds.add(tweet.id);
    seenTexts.add(textKey);
    tweets.push(tweet);
  }

  return tweets;
}

function first(raw: RawRecord, keys: string[]): unknown {
  for (const key of keys) {
    const value = raw[key];
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return undefined;
}

function asString(value: unknown): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  return String(value);
}

function asInt(value: unknown): number {
  const parsed = Number.parseInt(String(value ?? "0"), 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function asOptionalInt(value: unknown): number | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  return asInt(value);
}

function asBool(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") return ["1", "true", "yes", "y"].includes(value.trim().toLowerCase());
  return Boolean(value);
}

function unique(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const normalized = value.trim();
    const key = normalized.toLowerCase();
    if (!normalized || seen.has(key)) continue;
    seen.add(key);
    result.push(normalized);
  }
  return result;
}

function stripUrl(url: string): string {
  return url.replace(/[.,;:!?)]}]+$/, "");
}

function stableId(text: string, raw: RawRecord): string {
  return createHash("sha256")
    .update(`${text}|${String(raw.created_at ?? raw.createdAt ?? "")}`)
    .digest("hex")
    .slice(0, 16);
}

function mediaCount(raw: RawRecord): number {
  const media = raw.media ?? raw.extendedEntities ?? raw.attachments;
  if (Array.isArray(media)) return media.length;
  if (media && typeof media === "object") {
    const record = media as RawRecord;
    if (Array.isArray(record.media)) return record.media.length;
    if (Array.isArray(record.items)) return record.items.length;
    return 1;
  }
  return asInt(raw.media_count ?? raw.mediaCount);
}

