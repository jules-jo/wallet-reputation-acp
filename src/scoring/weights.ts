export interface ScoringWeights {
  readonly onChainActivity: number;
  readonly defiParticipation: number;
  readonly identity: number;
  readonly riskSignals: number;
}

export const DEFAULT_WEIGHTS: ScoringWeights = {
  onChainActivity: 0.3,
  defiParticipation: 0.3,
  identity: 0.2,
  riskSignals: 0.2,
};

export function validateWeights(weights: ScoringWeights): void {
  const sum =
    weights.onChainActivity +
    weights.defiParticipation +
    weights.identity +
    weights.riskSignals;

  if (Math.abs(sum - 1.0) > 0.001) {
    throw new Error(
      `Scoring weights must sum to 1.0, got ${sum.toFixed(4)}`
    );
  }

  for (const [key, value] of Object.entries(weights)) {
    if (value < 0 || value > 1) {
      throw new Error(`Weight "${key}" must be between 0 and 1, got ${value}`);
    }
  }
}
