import { normalizeHandle } from "../core/clean.js";
import { normalizeServiceBaseUrl, resolvedConfig } from "../config/config.js";

export interface XApiOptions {
  bearerToken?: string;
  baseUrl?: string;
  limit?: number;
  fetchImpl?: typeof fetch;
}

interface XApiResponse {
  data?: unknown;
  meta?: {
    next_token?: string;
  };
  errors?: unknown[];
}

export async function collectPublicProfile(handle: string, options: XApiOptions = {}): Promise<Record<string, unknown>[]> {
  const config = await resolvedConfig();
  const bearerToken = options.bearerToken ?? config.x.bearerToken;
  if (!bearerToken) {
    throw new Error("X API Bearer Token is missing. Run `pnpm murmur setup` or set X_BEARER_TOKEN.");
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const baseUrl = normalizeServiceBaseUrl(options.baseUrl ?? config.x.baseUrl ?? "https://api.x.com", "X API");
  const username = normalizeHandle(handle);
  const user = await lookupUser(username, { bearerToken, baseUrl, fetchImpl });

  if (user.protected === true) {
    throw new Error(`@${username} is a protected profile; murmur only collects public-profile data.`);
  }

  const requestedLimit = Math.max(1, options.limit ?? 100);
  const pageSize = Math.max(5, Math.min(100, requestedLimit));
  const records: Record<string, unknown>[] = [];
  let paginationToken: string | undefined;

  while (records.length < requestedLimit) {
    const url = new URL(`${baseUrl}/2/users/${encodeURIComponent(user.id)}/tweets`);
    url.searchParams.set("max_results", String(Math.min(pageSize, Math.max(5, requestedLimit - records.length))));
    url.searchParams.set("tweet.fields", "created_at,public_metrics,entities,referenced_tweets,attachments,author_id,in_reply_to_user_id");
    url.searchParams.set("expansions", "attachments.media_keys");
    url.searchParams.set("media.fields", "media_key,type,url,preview_image_url");
    if (paginationToken) url.searchParams.set("pagination_token", paginationToken);

    const page = await getJson(url, bearerToken, fetchImpl);
    const tweets = Array.isArray(page.data) ? page.data : [];
    for (const tweet of tweets) {
      if (isRecord(tweet)) {
        records.push(toRawTweet(tweet, username));
        if (records.length >= requestedLimit) break;
      }
    }

    paginationToken = page.meta?.next_token;
    if (!paginationToken) break;
  }

  return records;
}

async function lookupUser(
  username: string,
  options: { bearerToken: string; baseUrl: string; fetchImpl: typeof fetch }
): Promise<{ id: string; username: string; protected?: boolean }> {
  const url = new URL(`${options.baseUrl}/2/users/by/username/${encodeURIComponent(username)}`);
  url.searchParams.set("user.fields", "created_at,description,id,name,protected,public_metrics,username,verified");
  const response = await getJson(url, options.bearerToken, options.fetchImpl);
  if (!isRecord(response.data)) {
    throw new Error(`Could not resolve @${username} through X API.`);
  }
  const id = response.data.id;
  if (typeof id !== "string") {
    throw new Error(`X API user lookup for @${username} did not return a user id.`);
  }
  return {
    id,
    username: String(response.data.username ?? username),
    protected: response.data.protected === true
  };
}

async function getJson(url: URL, bearerToken: string, fetchImpl: typeof fetch): Promise<XApiResponse> {
  const response = await fetchImpl(url, {
    headers: {
      Authorization: `Bearer ${bearerToken}`
    }
  });
  const body = (await response.json()) as XApiResponse;
  if (!response.ok) {
    throw new Error(`X API request failed (${response.status}): ${JSON.stringify(body)}`);
  }
  if (Array.isArray(body.errors) && body.errors.length && !body.data) {
    throw new Error(`X API returned errors: ${JSON.stringify(body.errors)}`);
  }
  return body;
}

function toRawTweet(tweet: Record<string, unknown>, username: string): Record<string, unknown> {
  const id = String(tweet.id ?? "");
  const entities = isRecord(tweet.entities) ? tweet.entities : {};
  const metrics = isRecord(tweet.public_metrics) ? tweet.public_metrics : {};
  return {
    ...tweet,
    handle: username,
    url: id ? `https://x.com/${username}/status/${id}` : undefined,
    likeCount: metrics.like_count,
    replyCount: metrics.reply_count,
    repostCount: metrics.retweet_count,
    quoteCount: metrics.quote_count,
    viewCount: metrics.impression_count,
    isReply: typeof tweet.in_reply_to_user_id === "string",
    isQuote: hasReference(tweet, "quoted"),
    isRetweet: hasReference(tweet, "retweeted"),
    hashtags: extractEntityValues(entities.hashtags, "tag"),
    mentionedUsers: extractEntityValues(entities.mentions, "username"),
    urls: extractUrls(entities.urls),
    mediaCount: Array.isArray((tweet.attachments as Record<string, unknown> | undefined)?.media_keys)
      ? ((tweet.attachments as Record<string, unknown>).media_keys as unknown[]).length
      : 0
  };
}

function hasReference(tweet: Record<string, unknown>, type: string): boolean {
  return Array.isArray(tweet.referenced_tweets) && tweet.referenced_tweets.some((reference) => isRecord(reference) && reference.type === type);
}

function extractEntityValues(value: unknown, key: string): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => (isRecord(item) ? item[key] : undefined)).filter((item): item is string => typeof item === "string");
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
