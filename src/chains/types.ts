export interface IdentitySignal {
  readonly type: string;
  readonly value: string;
  readonly source: string;
}

export interface RiskFlag {
  readonly type: string;
  readonly severity: "low" | "medium" | "high" | "critical";
  readonly description: string;
}

export interface ChainData {
  readonly walletAge: number;
  readonly txCount: number;
  readonly uniqueContractsInteracted: number;
  readonly activeDays: number;
  readonly totalVolumeUsd: number;
  readonly defiProtocols: readonly string[];
  readonly hasLendingPositions: boolean;
  readonly hasLpPositions: boolean;
  readonly hasStaking: boolean;
  readonly identitySignals: readonly IdentitySignal[];
  readonly riskFlags: readonly RiskFlag[];
}

export interface ChainAdapter {
  readonly chain: string;
  supportsAddress(address: string): boolean;
  fetchChainData(address: string): Promise<ChainData>;
}
