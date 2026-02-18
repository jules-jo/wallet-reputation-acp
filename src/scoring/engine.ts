import type { ChainData } from "../chains/types.js";
import type { ReputationScore, RiskLevel, ScoreFactor } from "./types.js";
import { type ScoringWeights, DEFAULT_WEIGHTS, validateWeights } from "./weights.js";

export interface ScoringEngineOptions {
  readonly weights?: ScoringWeights;
}

export function computeReputationScore(
  address: string,
  chain: string,
  data: ChainData,
  options: ScoringEngineOptions = {}
): ReputationScore {
  const weights = options.weights ?? DEFAULT_WEIGHTS;
  validateWeights(weights);

  const onChainActivity = scoreOnChainActivity(data);
  const defiParticipation = scoreDefiParticipation(data);
  const identity = scoreIdentity(data);
  const riskSignals = scoreRiskSignals(data);

  const overallScore = clamp(
    Math.round(
      onChainActivity.score * weights.onChainActivity +
        defiParticipation.score * weights.defiParticipation +
        identity.score * weights.identity +
        riskSignals.score * weights.riskSignals
    ),
    0,
    100
  );

  return {
    address,
    chain,
    overallScore,
    riskLevel: deriveRiskLevel(overallScore, data),
    factors: {
      onChainActivity,
      defiParticipation,
      identity,
      riskSignals,
    },
    analyzedAt: new Date().toISOString(),
  };
}

function scoreOnChainActivity(data: ChainData): ScoreFactor {
  // Wallet age: up to 25 points (1 year+ = max)
  const ageScore = Math.min(25, Math.floor((data.walletAge / 365) * 25));
  // Transaction count: up to 25 points (100+ txs = max)
  const txScore = Math.min(25, Math.floor((data.txCount / 100) * 25));
  // Active days: up to 25 points (30+ days = max)
  const daysScore = Math.min(25, Math.floor((data.activeDays / 30) * 25));
  // Contract diversity: up to 25 points (20+ contracts = max)
  const contractScore = Math.min(
    25,
    Math.floor((data.uniqueContractsInteracted / 20) * 25)
  );

  return {
    score: clamp(ageScore + txScore + daysScore + contractScore, 0, 100),
    details: {
      walletAgeDays: data.walletAge,
      txCount: data.txCount,
      activeDays: data.activeDays,
      uniqueContracts: data.uniqueContractsInteracted,
    },
  };
}

function scoreDefiParticipation(data: ChainData): ScoreFactor {
  const protocolScore = Math.min(40, data.defiProtocols.length * 10);
  const lendingScore = data.hasLendingPositions ? 20 : 0;
  const lpScore = data.hasLpPositions ? 20 : 0;
  const stakingScore = data.hasStaking ? 20 : 0;

  return {
    score: clamp(protocolScore + lendingScore + lpScore + stakingScore, 0, 100),
    details: {
      protocols: data.defiProtocols,
      hasLending: data.hasLendingPositions,
      hasLp: data.hasLpPositions,
      hasStaking: data.hasStaking,
    },
  };
}

function scoreIdentity(data: ChainData): ScoreFactor {
  const hasEns = data.identitySignals.some((s) => s.type === "ens");
  const attestationCount = data.identitySignals.filter(
    (s) => s.type === "attestation"
  ).length;

  const ensScore = hasEns ? 50 : 0;
  const attestationScore = Math.min(50, attestationCount * 10);

  return {
    score: clamp(ensScore + attestationScore, 0, 100),
    details: {
      hasEns,
      attestationCount,
      signals: data.identitySignals,
    },
  };
}

const SEVERITY_PENALTIES: Record<string, number> = {
  critical: 50,
  high: 30,
  medium: 15,
  low: 5,
};

function scoreRiskSignals(data: ChainData): ScoreFactor {
  // Start at 100 (no risk) and deduct for flags
  const totalPenalty = data.riskFlags.reduce(
    (acc, flag) => acc + (SEVERITY_PENALTIES[flag.severity] ?? 0),
    0
  );

  return {
    score: clamp(100 - totalPenalty, 0, 100),
    details: {
      flagCount: data.riskFlags.length,
      flags: data.riskFlags,
    },
  };
}

function deriveRiskLevel(score: number, data: ChainData): RiskLevel {
  const hasCriticalFlag = data.riskFlags.some(
    (f) => f.severity === "critical"
  );
  if (hasCriticalFlag) return "critical";
  if (score >= 70) return "low";
  if (score >= 40) return "medium";
  if (score >= 10) return "high";
  return "critical";
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}
