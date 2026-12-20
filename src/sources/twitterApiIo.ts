import { normalizeHandle } from "../core/clean.js";
import { normalizeServiceBaseUrl, resolvedConfig } from "../config/config.js";

export interface TwitterApiIoOptions {
  apiKey?: string;
  baseUrl?: string;
  limit?: number;
  includeReplies?: boolean;
  fetchImpl?: typeof fetch;
}

interface TwitterApiIoResponse {
  status?: string;
  code?: number;
  msg?: string;
  message?: string;
  tweets?: unknown;
  data?: unknown;
  has_next_page?: boolean;
  next_cursor?: string;
}

export async function collectTwitterApiIoProfile(handle: string, options: TwitterApiIoOptions = {}): Promise<Record<string, unknown>[]> {
  const config = await resolvedConfig();
  const apiKey = options.apiKey ?? config.twitterApiIo.apiKey;
  if (!apiKey) {
    throw new Error("twitterapi.io API key is missing. Run `pnpm murmur setup` or set TWITTERAPI_IO_KEY.");
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const baseUrl = normalizeServiceBaseUrl(options.baseUrl ?? config.twitterApiIo.baseUrl ?? "https://api.twitterapi.io", "twitterapi.io");
  if (options.baseUrl && !options.apiKey && new URL(baseUrl).origin !== new URL(config.twitterApiIo.baseUrl!).origin) {
    throw new Error("Set an explicit apiKey when switching timeline hosts.");
  }
  const username = normalizeHandle(handle);
  const requestedLimit = Math.max(1, options.limit ?? 100);
  const records: Record<string, unknown>[] = [];
  const seenCursors = new Set<string>();
  let cursor = "";

  while (records.length < requestedLimit) {
    const url = new URL(`${baseUrl}/twitter/user/last_tweets`);
    url.searchParams.set("userName", username);
    url.searchParams.set("includeReplies", String(Boolean(options.includeReplies)));
    if (cursor) url.searchParams.set("cursor", cursor);

    const page = await getJson(url, apiKey, fetchImpl);
    for (const tweet of extractTweets(page)) {
      records.push(toRawTweet(tweet, username));
      if (records.length >= requestedLimit) break;
    }

    cursor = page.next_cursor ?? "";
    if (!page.has_next_page || !cursor || records.length >= requestedLimit) break;
    if (seenCursors.has(cursor)) {
      throw new Error("Timeline returned a repeated cursor. Stopping before another request.");
    }
    seenCursors.add(cursor);
  }

  return records;
}

async function getJson(url: URL, apiKey: string, fetchImpl: typeof fetch): Promise<TwitterApiIoResponse> {
  const response = await fetchImpl(url, {
    redirect: "error",
    headers: {
      "X-API-Key": apiKey
    }
  });
  if (response.status === 410) {
    throw new Error(
      "Timeline endpoint retired (HTTP 410). Check TWITTERAPI_IO_BASE_URL and TWITTERAPI_IO_KEY together or run `pnpm murmur setup`."
    );
  }
  const body = (await response.json()) as TwitterApiIoResponse;
  if (!response.ok) {
    throw new Error(`twitterapi.io request failed (${response.status}): ${JSON.stringify(body)}`);
  }
  if (body.status === "error") {
    throw new Error(`twitterapi.io returned an error: ${body.msg ?? body.message ?? JSON.stringify(body)}`);
  }
  return body;
}

function extractTweets(body: TwitterApiIoResponse): Record<string, unknown>[] {
  if (Array.isArray(body.tweets)) return body.tweets.filter(isRecord);
  if (isRecord(body.data)) {
    const tweets = body.data.tweets;
    if (Array.isArray(tweets)) return tweets.filter(isRecord);
  }
  return [];
}

function toRawTweet(tweet: Record<string, unknown>, fallbackUsername: string): Record<string, unknown> {
  const author = isRecord(tweet.author) ? tweet.author : {};
  const entities = isRecord(tweet.entities) ? tweet.entities : {};
  const username = typeof author.userName === "string" ? normalizeHandle(author.userName) : fallbackUsername;
  const url = typeof tweet.twitterUrl === "string" ? tweet.twitterUrl : typeof tweet.url === "string" ? tweet.url : undefined;

  return {
    ...tweet,
    handle: username,
    url,
    repostCount: tweet.retweetCount,
    isRetweet: Boolean(tweet.retweeted_tweet),
    isQuote: Boolean(tweet.quoted_tweet),
    hashtags: extractHashtags(entities.hashtags),
    mentionedUsers: extractMentions(entities.user_mentions),
    urls: extractUrls(entities.urls),
    mediaCount: Array.isArray(tweet.extendedEntities) ? tweet.extendedEntities.length : 0
  };
}

function extractHashtags(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => (isRecord(item) ? item.text ?? item.tag : undefined)).filter((item): item is string => typeof item === "string");
}

function extractMentions(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (isRecord(item) ? item.screen_name ?? item.username ?? item.name : undefined))
    .filter((item): item is string => typeof item === "string");
}

function extractUrls(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (isRecord(item) ? item.expanded_url ?? item.unwound_url ?? item.url : undefined))
    .filter((item): item is string => typeof item === "string");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

