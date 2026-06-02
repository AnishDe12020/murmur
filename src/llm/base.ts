export interface LlmProvider {
  completeJson(system: string, user: string, schema?: Record<string, unknown>): Promise<Record<string, unknown>>;
}

