export type RawRecord = Record<string, unknown>;

export interface Tweet {
  id: string;
  handle: string;
  text: string;
  createdAt?: string;
  url?: string;
  likeCount: number;
  replyCount: number;
  repostCount: number;
  quoteCount: number;
  viewCount?: number;
  isReply: boolean;
  isQuote: boolean;
  isRetweet: boolean;
  mentionedUsers: string[];
  hashtags: string[];
  urls: string[];
  mediaCount: number;
  originalText?: string;
  raw: RawRecord;
}

export interface CountItem {
  value: string;
  count: number;
}

export interface Features {
  totalTweetsAnalyzed: number;
  dateRange: { start: string | null; end: string | null };
  tweetTypeCounts: Record<"original" | "reply" | "quote" | "repost", number>;
  tweetTypeRatio: Record<"original" | "reply" | "quote" | "repost", number>;
  averageTweetLength: number;
  medianTweetLength: number;
  postingFrequencyByHour: Record<string, number>;
  postingFrequencyByDay: Record<string, number>;
  topHashtags: CountItem[];
  topMentions: CountItem[];
  topLinkedDomains: CountItem[];
  topRepeatedPhrases: CountItem[];
  punctuationEmojisCapsProfanitySignals: Record<string, number>;
  engagementByTweetType: Record<string, { count: number; total: number; average: number }>;
  bestPerformingTweetExamples: Array<Record<string, unknown>>;
  topicClusters: unknown[];
  writingFormatGuesses: string[];
}

export function engagementScore(tweet: Tweet): number {
  return tweet.likeCount + tweet.replyCount + tweet.repostCount + tweet.quoteCount;
}

