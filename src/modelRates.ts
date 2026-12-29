import gateway from "./openrouter-rates.json";

// Public standard text USD per million, reviewed 2026-12-29. Display only.
// Never use these estimates for reservations or actual charges.
type Pair = [number, number];
type Rate = [number, number, ...([] | [number, number])];
const direct: Record<string, Record<string, Rate>> = {
  // https://developers.openai.com/api/docs/pricing and /api/docs/models/{id}
  openai: {
    "chat-latest": [5, 30],
    "gpt-5.2": [1.75, 14],
    "gpt-5.2-pro": [21, 168],
    "gpt-5.4": [2.5, 15],
    "gpt-5.4-mini": [0.75, 4.5],
    "gpt-5.4-pro": [30, 180],
    "gpt-5.5": [5, 30],
    "gpt-5.5-pro": [30, 180],
    "gpt-5.6-luna": [0.2, 1.2],
    "gpt-5.6-sol": [5, 30],
    "gpt-5.6-terra": [2, 12],
    "gpt-6-astra": [10, 50],
    "gpt-6-sol": [2, 10],
    "gpt-6.1-sol": [2, 10],
    "gpt-6.2-astra": [8, 40],
    "gpt-6.3-astra": [8, 40, 16, 60],
    "gpt-6.2-sol": [2, 10, 4, 15],
    "gpt-6.1-terra": [1, 5, 2, 7.5],
    "gpt-6-luna": [0.1, 0.5, 0.2, 0.75],
  },
  // https://platform.claude.com/docs/en/about-claude/pricing
  anthropic: {
    "claude-fable-5": [10, 50],
    "claude-fable-5-1": [10, 50],
    "claude-fable-5-2": [8, 40],
    "claude-opus-5-6": [4, 20],
    "claude-opus-5-5": [4, 20],
    "claude-opus-5": [5, 25],
    "claude-opus-4-8": [5, 25],
    "claude-opus-4-7": [5, 25],
    "claude-opus-4-6": [5, 25],
    "claude-sonnet-5-6": [2, 10],
    "claude-sonnet-5-5": [2, 10],
    "claude-sonnet-5": [2, 10],
    "claude-sonnet-4-6": [3, 15],
    "claude-haiku-4-5-20251001": [1, 5],
    "claude-haiku-5-5": [0.1, 0.5, 0.5, 2.5],
  },
  // https://ai.google.dev/gemini-api/docs/pricing
  google: {
    "gemini-4-carbon": [4, 20],
    "gemini-4-neon": [3, 15],
    "gemini-4-hydrogen": [1.5, 7.5],
    "gemini-helium": [1.5, 7.5],
    "gemini-3.8-flash": [1.5, 7.5],
    "gemini-3.5-flash-lite": [0.3, 2.5],
    "gemini-3.1-flash-lite": [0.25, 1.5],
    "gemini-3.1-pro-preview": [2, 12, 4, 18],
    "gemini-2.5-flash-lite": [0.1, 0.4],
  },
  // https://docs.x.ai/developers/models
  xai: {
    "grok-4.20-0309-non-reasoning": [1.25, 2.5],
    "grok-4.20-0309-reasoning": [1.25, 2.5],
    "grok-4.20-multi-agent-0309": [1.25, 2.5],
    "grok-4.3": [1.25, 2.5],
    "grok-4.5": [2, 6],
    "grok-4.6": [2, 6],
    "grok-4.7": [2, 6],
  },
  // https://dev.meta.ai/docs/pricing-rate-limits
  meta: {
    "muse-ember-1.0": [0.1, 0.5, 0.3, 1.5],
    "muse-ember-1.1": [0.07, 0.35],
    "muse-spark-1.1": [1.25, 4.25],
    "muse-spark-1.2": [1.25, 4.25],
    "muse-spark-1.3": [1.25, 4.25],
    "muse-wonder-1.0": [4, 20],
  },
  // https://help.typesafe.ai/articles/5187202169-how-much-does-jev-cost
  typesafe: {
    "jev-latest": [0.042, 0],
    "jev-preview": [0.042, 0],
    "jev-1.16.0": [0.042, 0],
  },
};
export function lookup(provider: string, model: string, now = Date.now()) {
  // Google AI Studio lists Gemma 4 only on the free tier. Gateway rates vary.
  if (provider === "google" && /^gemma-4-(26b-a4b|31b)-it$/.test(model))
    return { input: 0, output: 0, request: null };
  if (provider === "openrouter") {
    return Object.hasOwn(gateway, model)
      ? gateway[model as keyof typeof gateway]
      : undefined;
  }
  const id =
    provider === "openai" ? model.replace(/-\d{4}-\d{2}-\d{2}$/, "") : model;
  const row = direct[provider]?.[id];
  if (!Array.isArray(row)) return;
  const discount = now < Date.UTC(2027, 0, 1);
  const [input, output] =
    discount && provider === "google" && id === "gemini-3.8-flash"
      ? [0.75, 3.75]
      : discount && provider === "typesafe" && id === "jev-1.16.0"
        ? [0.021, 0]
        : row;
  const long: Pair | undefined =
    row.length === 4 ? [row[2], row[3]] : undefined;
  return { input: input / 1e6, output: output / 1e6, request: null, long };
}
