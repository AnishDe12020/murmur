import type { Features } from "../core/models.js";

export function renderProfileMarkdown(handle: string, features: Features, analysis: Record<string, unknown> = {}): string {
  const lines = [
    `# @${handle} murmur report`,
    "",
    "## Snapshot",
    "",
    `- Tweets analyzed: ${features.totalTweetsAnalyzed}`,
    `- Date range: ${features.dateRange.start} to ${features.dateRange.end}`,
    `- Average length: ${features.averageTweetLength.toFixed(1)}`,
    `- Median length: ${features.medianTweetLength.toFixed(1)}`,
    "",
    "## Writing Formats",
    "",
    ...(features.writingFormatGuesses.length ? features.writingFormatGuesses.map((item) => `- ${item}`) : ["- No strong format signals found."]),
    "",
    "## Top Hashtags",
    "",
    ...(features.topHashtags.length ? features.topHashtags.slice(0, 10).map((item) => `- #${item.value} (${item.count})`) : ["- None"]),
    "",
    "## Top Mentions",
    "",
    ...(features.topMentions.length ? features.topMentions.slice(0, 10).map((item) => `- @${item.value} (${item.count})`) : ["- None"])
  ];
  if (Object.keys(analysis).length) {
    lines.push("", "## LLM Analysis", "", String(analysis.summary ?? JSON.stringify(analysis, null, 2)));
  }
  return `${lines.join("\n")}\n`;
}

export function renderCompareMarkdown(profiles: Array<Record<string, unknown>>): string {
  const lines = ["# murmur comparison", ""];
  for (const profile of profiles) {
    lines.push(
      `## @${String(profile.handle)}`,
      "",
      `- Tweets analyzed: ${String(profile.totalTweetsAnalyzed)}`,
      `- Average length: ${Number(profile.averageTweetLength ?? 0).toFixed(1)}`,
      `- Format guesses: ${Array.isArray(profile.writingFormatGuesses) ? profile.writingFormatGuesses.join(", ") : "none"}`,
      ""
    );
  }
  return lines.join("\n");
}

