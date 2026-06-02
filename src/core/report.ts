import { engagementScore, type Features, type Tweet } from "./models.js";

export function representativeTweets(tweets: Tweet[], limit = 24): Array<Record<string, unknown>> {
  const selected: Tweet[] = [];
  const seen = new Set<string>();
  const groups = [
    [...tweets].sort((a, b) => engagementScore(b) - engagementScore(a)).slice(0, Math.max(3, Math.floor(limit / 4))),
    tweets.slice(Math.max(0, Math.floor(tweets.length / 2) - 3), Math.floor(tweets.length / 2) + 3),
    [...tweets].sort((a, b) => engagementScore(a) - engagementScore(b)).slice(0, Math.max(2, Math.floor(limit / 6))),
    tweets.filter((tweet) => tweet.isReply).slice(0, Math.max(2, Math.floor(limit / 6))),
    tweets.filter((tweet) => tweet.isQuote).slice(0, Math.max(2, Math.floor(limit / 6)))
  ];
  for (const group of groups) {
    for (const tweet of group) {
      if (selected.length >= limit || seen.has(tweet.id)) continue;
      seen.add(tweet.id);
      selected.push(tweet);
    }
  }
  return selected.map((tweet) => ({
    id: tweet.id,
    url: tweet.url,
    text: tweet.text,
    type: tweet.isReply ? "reply" : tweet.isQuote ? "quote" : tweet.isRetweet ? "repost" : "original",
    engagementScore: engagementScore(tweet)
  }));
}

export function buildAnalysisMessages(features: Features, tweets: Tweet[]): { system: string; user: string } {
  return {
    system:
      "You analyze public X/Twitter profiles from compact deterministic features and representative public tweets. Return concise, grounded JSON. Do not infer private facts.",
    user: JSON.stringify(
      {
        task: "Create a taste and tweeting-style report.",
        features,
        representativeTweets: representativeTweets(tweets),
        requiredSections: [
          "core_topics",
          "writing_style",
          "tone_and_personality_signals",
          "repeated_phrases_and_hooks",
          "tweet_archetypes",
          "engagement_patterns",
          "posting_rhythm",
          "communities_orbit",
          "likes_dislikes_amplifies_avoids",
          "representative_examples"
        ]
      },
      null,
      2
    )
  };
}

export function fallbackAnalysis(features: Features): Record<string, unknown> {
  return {
    status: "llm_not_configured",
    summary: "Deterministic features were generated, but no configured LLM provider was available.",
    coreTopics: features.topHashtags.slice(0, 10).map((item) => item.value),
    writingStyle: {
      averageTweetLength: features.averageTweetLength,
      formatGuesses: features.writingFormatGuesses
    },
    engagementPatterns: features.engagementByTweetType
  };
}

