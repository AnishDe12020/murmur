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
  const metrics = isRecord(raw.public_metrics) ? raw.public_metrics : {};
  const urls = unique([...arrayOfStrings(raw.urls), ...entityUrls(raw), ...[...text.matchAll(urlRe)].map((match) => match[0] ?? "")].map(stripUrl));

  return {
    id,
    handle: normalizeHandle(String(first(raw, ["handle", "username", "screenName"]) ?? handle)),
    text,
    createdAt: asString(first(raw, ["created_at", "createdAt", "timestamp", "time"])),
    url: asString(first(raw, ["url", "tweetUrl", "twitterUrl"])),
    likeCount: asInt(first(raw, ["like_count", "likeCount", "favorite_count", "favorites", "likes"]) ?? metrics.like_count),
    replyCount: asInt(first(raw, ["reply_count", "replyCount", "replies"]) ?? metrics.reply_count),
    repostCount: asInt(first(raw, ["repost_count", "retweetCount", "retweets", "reposts"]) ?? metrics.retweet_count),
    quoteCount: asInt(first(raw, ["quote_count", "quoteCount", "quotes"]) ?? metrics.quote_count),
    viewCount: asOptionalInt(first(raw, ["view_count", "viewCount", "views"]) ?? metrics.impression_count),
    isReply:
      asBool(first(raw, ["is_reply", "isReply"])) ||
      Boolean(first(raw, ["inReplyToTweetId", "in_reply_to_status_id"])) ||
      text.startsWith("@"),
    isQuote: asBool(first(raw, ["is_quote", "isQuote"])) || Boolean(first(raw, ["quotedTweet", "quoted_tweet"])) || hasReference(raw, "quoted"),
    isRetweet: asBool(first(raw, ["is_retweet", "isRetweet", "isRepost"])) || text.startsWith("RT @") || hasReference(raw, "retweeted"),
    mentionedUsers: unique([...arrayOfStrings(raw.mentionedUsers), ...entityValues(raw, "mentions", "username"), ...[...text.matchAll(mentionRe)].map((match) => match[1] ?? "")]),
    hashtags: unique([...arrayOfStrings(raw.hashtags), ...entityValues(raw, "hashtags", "tag"), ...[...text.matchAll(hashtagRe)].map((match) => match[1] ?? "")]),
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
    if (Array.isArray(record.media_keys)) return record.media_keys.length;
    return 1;
  }
  return asInt(raw.media_count ?? raw.mediaCount);
}

function arrayOfStrings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function entityValues(raw: RawRecord, group: string, key: string): string[] {
  const entities = isRecord(raw.entities) ? raw.entities : {};
  const value = entities[group];
  if (!Array.isArray(value)) return [];
  return value.map((item) => (isRecord(item) ? item[key] : undefined)).filter((item): item is string => typeof item === "string");
}

function entityUrls(raw: RawRecord): string[] {
  const entities = isRecord(raw.entities) ? raw.entities : {};
  const value = entities.urls;
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (isRecord(item) ? item.expanded_url ?? item.unwound_url ?? item.url : undefined))
    .filter((item): item is string => typeof item === "string");
}

function hasReference(raw: RawRecord, type: string): boolean {
  return Array.isArray(raw.referenced_tweets) && raw.referenced_tweets.some((reference) => isRecord(reference) && reference.type === type);
}

function isRecord(value: unknown): value is RawRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
