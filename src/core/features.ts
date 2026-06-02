import { engagementScore, type CountItem, type Features, type Tweet } from "./models.js";

const wordRe = /[A-Za-z0-9']+/g;
const emojiRe = /[\u{1F300}-\u{1FAFF}]/gu;
const profanity = new Set(["fuck", "shit", "damn"]);

export function extractFeatures(tweets: Tweet[]): Features {
  if (tweets.length === 0) return emptyFeatures();

  const lengths = tweets.map((tweet) => tweet.text.length);
  const counts = { original: 0, reply: 0, quote: 0, repost: 0 };
  for (const tweet of tweets) counts[tweetType(tweet)] += 1;

  const grouped = new Map<string, number[]>();
  for (const tweet of tweets) {
    const type = tweetType(tweet);
    grouped.set(type, [...(grouped.get(type) ?? []), engagementScore(tweet)]);
  }

  const created = tweets.map((tweet) => tweet.createdAt).filter(Boolean).sort() as string[];
  return {
    totalTweetsAnalyzed: tweets.length,
    dateRange: created.length ? { start: created[0] ?? null, end: created.at(-1) ?? null } : { start: null, end: null },
    tweetTypeCounts: counts,
    tweetTypeRatio: {
      original: counts.original / tweets.length,
      reply: counts.reply / tweets.length,
      quote: counts.quote / tweets.length,
      repost: counts.repost / tweets.length
    },
    averageTweetLength: average(lengths),
    medianTweetLength: median(lengths),
    postingFrequencyByHour: postingFrequency(tweets, "hour"),
    postingFrequencyByDay: postingFrequency(tweets, "day"),
    topHashtags: top(tweets.flatMap((tweet) => tweet.hashtags)),
    topMentions: top(tweets.flatMap((tweet) => tweet.mentionedUsers)),
    topLinkedDomains: top(domains(tweets)),
    topRepeatedPhrases: repeatedPhrases(tweets),
    punctuationEmojisCapsProfanitySignals: signals(tweets),
    engagementByTweetType: Object.fromEntries(
      (["original", "reply", "quote", "repost"] as const).map((type) => {
        const scores = grouped.get(type) ?? [];
        return [type, { count: scores.length, total: sum(scores), average: scores.length ? average(scores) : 0 }];
      })
    ),
    bestPerformingTweetExamples: [...tweets]
      .sort((a, b) => engagementScore(b) - engagementScore(a))
      .slice(0, 5)
      .map(tweetExample),
    topicClusters: [],
    writingFormatGuesses: formatGuesses(tweets)
  };
}

function emptyFeatures(): Features {
  return {
    totalTweetsAnalyzed: 0,
    dateRange: { start: null, end: null },
    tweetTypeCounts: { original: 0, reply: 0, quote: 0, repost: 0 },
    tweetTypeRatio: { original: 0, reply: 0, quote: 0, repost: 0 },
    averageTweetLength: 0,
    medianTweetLength: 0,
    postingFrequencyByHour: {},
    postingFrequencyByDay: {},
    topHashtags: [],
    topMentions: [],
    topLinkedDomains: [],
    topRepeatedPhrases: [],
    punctuationEmojisCapsProfanitySignals: {},
    engagementByTweetType: {},
    bestPerformingTweetExamples: [],
    topicClusters: [],
    writingFormatGuesses: []
  };
}

function tweetType(tweet: Tweet): "original" | "reply" | "quote" | "repost" {
  if (tweet.isRetweet) return "repost";
  if (tweet.isQuote) return "quote";
  if (tweet.isReply) return "reply";
  return "original";
}

function top(values: string[], limit = 20): CountItem[] {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([value, count]) => ({ value, count }));
}

function domains(tweets: Tweet[]): string[] {
  return tweets.flatMap((tweet) =>
    tweet.urls
      .map((url) => {
        try {
          return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
        } catch {
          return "";
        }
      })
      .filter(Boolean)
  );
}

function postingFrequency(tweets: Tweet[], part: "hour" | "day"): Record<string, number> {
  const counts = new Map<string, number>();
  for (const tweet of tweets) {
    if (!tweet.createdAt) continue;
    const key = part === "hour" ? tweet.createdAt.slice(11, 13) : tweet.createdAt.slice(0, 10);
    if (!key) continue;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Object.fromEntries([...counts.entries()].sort());
}

function repeatedPhrases(tweets: Tweet[]): CountItem[] {
  const counts = new Map<string, number>();
  for (const tweet of tweets) {
    const words = [...tweet.text.replace(/https?:\/\/\S+/g, "").matchAll(wordRe)].map(([word]) => word.toLowerCase());
    for (const size of [2, 3, 4]) {
      for (let index = 0; index <= words.length - size; index += 1) {
        const phrase = words.slice(index, index + size).join(" ");
        counts.set(phrase, (counts.get(phrase) ?? 0) + 1);
      }
    }
  }
  return [...counts.entries()]
    .filter(([, count]) => count > 1)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 20)
    .map(([value, count]) => ({ value, count }));
}

function signals(tweets: Tweet[]): Record<string, number> {
  const text = tweets.map((tweet) => tweet.text).join("\n");
  const words = [...text.matchAll(wordRe)].map(([word]) => word);
  return {
    exclamationCount: [...text.matchAll(/!/g)].length,
    questionCount: [...text.matchAll(/\?/g)].length,
    emojiCount: [...text.matchAll(emojiRe)].length,
    capsWordCount: words.filter((word) => word.length > 2 && word === word.toUpperCase()).length,
    profanityCount: words.filter((word) => profanity.has(word.toLowerCase())).length
  };
}

function formatGuesses(tweets: Tweet[]): string[] {
  const counts = new Map<string, number>();
  const add = (name: string) => counts.set(name, (counts.get(name) ?? 0) + 1);
  for (const tweet of tweets) {
    const text = tweet.text.toLowerCase();
    if (tweet.isReply) add("reply guy");
    if (tweet.urls.length) add("link commentary");
    if (text.includes("hot take") || text.startsWith("take:") || text.startsWith("thesis:")) add("hot take");
    if (/(^|\n)\s*(1\.|1\/|•|- )/.test(tweet.text)) add("list");
    if (text.includes("thread") || /\b1\/\d+\b/.test(text)) add("thread");
    if (["launch", "product", "startup", "shipping"].some((word) => text.includes(word))) add("product/startup update");
    if (["technical", "code", "api", "model", "infra"].some((word) => text.includes(word))) add("technical explainer");
    if (["i think", "life", "truth", "taste", "compounds"].some((word) => text.includes(word)) && tweet.text.length < 180) add("aphorism");
    if (["lol", "meme", "reaction"].some((word) => text.includes(word))) add("meme/reaction");
    if (["my ", "today", "personal"].some((word) => text.includes(word))) add("personal update");
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([name]) => name);
}

function tweetExample(tweet: Tweet): Record<string, unknown> {
  return {
    id: tweet.id,
    url: tweet.url,
    text: tweet.text,
    engagementScore: engagementScore(tweet),
    likeCount: tweet.likeCount,
    replyCount: tweet.replyCount,
    repostCount: tweet.repostCount,
    quoteCount: tweet.quoteCount
  };
}

function average(values: number[]): number {
  return values.length ? sum(values) / values.length : 0;
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2 : sorted[mid] ?? 0;
}

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

