export const SERVICE_REQUIREMENT_SCHEMA = {
  type: "object",
  properties: {
    wallet_address: {
      type: "string",
      description: "Wallet address to score",
    },
    chain_hint: {
      type: "string",
      enum: ["ethereum", "polygon", "arbitrum", "base", "solana", "auto"],
      default: "auto",
    },
  },
  required: ["wallet_address"],
} as const;

export const DELIVERABLE_SCHEMA = {
  type: "object",
  properties: {
    wallet_address: { type: "string" },
    chain: { type: "string" },
    reputation_score: { type: "number", minimum: 0, maximum: 100 },
    risk_level: {
      type: "string",
      enum: ["low", "medium", "high", "critical"],
    },
    factors: { type: "object" },
    analyzed_at: { type: "string" },
  },
} as const;

export interface ServiceRequirement {
  readonly wallet_address: string;
  readonly chain_hint?: string;
}

export function parseServiceRequirement(
  input: unknown
): ServiceRequirement | null {
  if (typeof input !== "object" || input === null) return null;
  const obj = input as Record<string, unknown>;
  if (typeof obj.wallet_address !== "string" || !obj.wallet_address) {
    return null;
  }
  return {
    wallet_address: obj.wallet_address,
    chain_hint:
      typeof obj.chain_hint === "string" ? obj.chain_hint : undefined,
  };
}
