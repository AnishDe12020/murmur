import { normalizeServiceBaseUrl, resolvedConfig } from "../config/config.js";
import type { LlmProvider } from "./base.js";

export class KimiProvider implements LlmProvider {
  constructor(
    private readonly apiKey?: string,
    private readonly baseUrl?: string,
    private readonly model = "kimi-k2.6-turbo"
  ) {}

  static async fromConfig(model?: string): Promise<KimiProvider> {
    const config = await resolvedConfig();
    return new KimiProvider(config.kimi.apiKey, config.kimi.baseUrl ? normalizeServiceBaseUrl(config.kimi.baseUrl, "Kimi") : undefined, model ?? config.kimi.model);
  }

  get isConfigured(): boolean {
    return Boolean(this.apiKey && this.baseUrl);
  }

  async completeJson(system: string, user: string, schema?: Record<string, unknown>): Promise<Record<string, unknown>> {
    if (!this.isConfigured) {
      throw new Error("KIMI_API_KEY and KIMI_BASE_URL are required for Kimi analysis.");
    }
    const response = await fetch(this.baseUrl!, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: this.model,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user }
        ],
        ...(schema ? { schema } : {})
      })
    });
    if (!response.ok) throw new Error(`Kimi request failed: ${response.status} ${await response.text()}`);
    return parseJsonResponse((await response.json()) as Record<string, unknown>);
  }
}

function parseJsonResponse(data: Record<string, unknown>): Record<string, unknown> {
  const choices = data.choices;
  if (Array.isArray(choices) && choices.length > 0) {
    const first = choices[0] as Record<string, unknown>;
    const message = first.message as Record<string, unknown> | undefined;
    const content = message?.content ?? first.text;
    if (typeof content === "object" && content !== null) return content as Record<string, unknown>;
    if (typeof content === "string") return JSON.parse(content) as Record<string, unknown>;
  }
  return data;
}
