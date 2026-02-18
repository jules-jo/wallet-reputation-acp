const KNOWN_SOLANA_PROGRAMS: Record<string, string> = {
  // Marinade Finance
  MarBmsSgKXdrN1egZf5sqe1TMai9K1rChYNDJgjq7aD: "marinade",
  // Raydium AMM
  "675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8": "raydium",
  // Jupiter Aggregator
  JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4: "jupiter",
  // Orca Whirlpool
  whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc: "orca",
  // Solend
  So1endDq2YkqhipRh3WViPa8hFb7GrFT7TRhDaSV4Wc: "solend",
  // Mango Markets
  "4MangoMjqJ2firMokCjjGPuH8rHmmeLN9vJTNuQuNKjn": "mango",
};

export interface SolanaDefiAnalysis {
  readonly protocols: readonly string[];
  readonly hasLendingPositions: boolean;
  readonly hasLpPositions: boolean;
  readonly hasStaking: boolean;
}

export function analyzeSolanaDefiInteractions(
  programIds: readonly string[]
): SolanaDefiAnalysis {
  const matchedProtocols = new Set<string>();

  for (const pid of programIds) {
    const protocol = KNOWN_SOLANA_PROGRAMS[pid];
    if (protocol) {
      matchedProtocols.add(protocol);
    }
  }

  const protocolList = [...matchedProtocols];

  return {
    protocols: protocolList,
    hasLendingPositions: protocolList.some(
      (p) => p === "solend" || p === "mango"
    ),
    hasLpPositions: protocolList.some(
      (p) => p === "raydium" || p === "orca"
    ),
    hasStaking: protocolList.some((p) => p === "marinade"),
  };
}
