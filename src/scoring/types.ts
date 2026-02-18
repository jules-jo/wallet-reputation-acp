export type RiskLevel = "low" | "medium" | "high" | "critical";

export interface ScoreFactor {
  readonly score: number;
  readonly details: Readonly<Record<string, unknown>>;
}

export interface ReputationScore {
  readonly address: string;
  readonly chain: string;
  readonly overallScore: number;
  readonly riskLevel: RiskLevel;
  readonly factors: {
    readonly onChainActivity: ScoreFactor;
    readonly defiParticipation: ScoreFactor;
    readonly identity: ScoreFactor;
    readonly riskSignals: ScoreFactor;
  };
  readonly analyzedAt: string;
}
