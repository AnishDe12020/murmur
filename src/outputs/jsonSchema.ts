export const profileExportSchema = {
  type: "object",
  required: ["handle", "features", "analysis"],
  properties: {
    handle: { type: "string" },
    features: { type: "object" },
    analysis: { type: "object" }
  }
} as const;

