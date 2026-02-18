import { describe, it, expect } from "vitest";
import { computeReputationScore } from "../../src/scoring/engine.js";
import type { ChainData } from "../../src/chains/types.js";

const BASE_ADDRESS = "0x1234567890abcdef1234567890abcdef12345678";

function makeChainData(overrides: Partial<ChainData> = {}): ChainData {
  return {
    walletAge: 365,
    txCount: 100,
    uniqueContractsInteracted: 20,
    activeDays: 30,
    totalVolumeUsd: 50000,
    defiProtocols: ["aave-v3", "uniswap-v3", "lido"],
    hasLendingPositions: true,
    hasLpPositions: true,
    hasStaking: true,
    identitySignals: [
      { type: "ens", value: "user.eth", source: "ENS" },
      { type: "attestation", value: "0xschema1", source: "EAS:0x123" },
    ],
    riskFlags: [],
    ...overrides,
  };
}

describe("computeReputationScore", () => {
  it("produces a high score for an active, established wallet", () => {
    const result = computeReputationScore(
      BASE_ADDRESS,
      "ethereum",
      makeChainData()
    );

    expect(result.overallScore).toBeGreaterThanOrEqual(70);
    expect(result.riskLevel).toBe("low");
    expect(result.address).toBe(BASE_ADDRESS);
    expect(result.chain).toBe("ethereum");
    expect(result.analyzedAt).toBeTruthy();
  });

  it("produces a low score for a brand new empty wallet", () => {
    const result = computeReputationScore(
      BASE_ADDRESS,
      "ethereum",
      makeChainData({
        walletAge: 0,
        txCount: 0,
        uniqueContractsInteracted: 0,
        activeDays: 0,
        totalVolumeUsd: 0,
        defiProtocols: [],
        hasLendingPositions: false,
        hasLpPositions: false,
        hasStaking: false,
        identitySignals: [],
        riskFlags: [],
      })
    );

    // Only risk signals gives 100, weighted at 0.2 = 20
    expect(result.overallScore).toBeLessThanOrEqual(25);
    expect(result.riskLevel).toBe("high");
  });

  it("penalizes wallets with risk flags", () => {
    const cleanResult = computeReputationScore(
      BASE_ADDRESS,
      "ethereum",
      makeChainData()
    );

    const flaggedResult = computeReputationScore(
      BASE_ADDRESS,
      "ethereum",
      makeChainData({
        riskFlags: [
          {
            type: "mixer_usage",
            severity: "high",
            description: "Interacted with Tornado Cash",
          },
        ],
      })
    );

    expect(flaggedResult.overallScore).toBeLessThan(cleanResult.overallScore);
  });

  it("marks critical risk level when critical flag present", () => {
    const result = computeReputationScore(
      BASE_ADDRESS,
      "ethereum",
      makeChainData({
        riskFlags: [
          {
            type: "sanctioned",
            severity: "critical",
            description: "OFAC sanctioned address",
          },
        ],
      })
    );

    expect(result.riskLevel).toBe("critical");
  });

  it("clamps score between 0 and 100", () => {
    const result = computeReputationScore(
      BASE_ADDRESS,
      "ethereum",
      makeChainData({
        riskFlags: [
          { type: "a", severity: "critical", description: "Flag 1" },
          { type: "b", severity: "critical", description: "Flag 2" },
          { type: "c", severity: "critical", description: "Flag 3" },
        ],
      })
    );

    expect(result.overallScore).toBeGreaterThanOrEqual(0);
    expect(result.overallScore).toBeLessThanOrEqual(100);
  });

  it("respects custom weights", () => {
    const data = makeChainData({
      identitySignals: [],
      defiProtocols: [],
      hasLendingPositions: false,
      hasLpPositions: false,
      hasStaking: false,
    });

    const identityHeavy = computeReputationScore(
      BASE_ADDRESS,
      "ethereum",
      data,
      {
        weights: {
          onChainActivity: 0.1,
          defiParticipation: 0.1,
          identity: 0.7,
          riskSignals: 0.1,
        },
      }
    );

    const activityHeavy = computeReputationScore(
      BASE_ADDRESS,
      "ethereum",
      data,
      {
        weights: {
          onChainActivity: 0.7,
          defiParticipation: 0.1,
          identity: 0.1,
          riskSignals: 0.1,
        },
      }
    );

    // Activity-heavy should score higher since data has strong on-chain activity but no identity
    expect(activityHeavy.overallScore).toBeGreaterThan(
      identityHeavy.overallScore
    );
  });

  it("rejects invalid weights that don't sum to 1", () => {
    expect(() =>
      computeReputationScore(BASE_ADDRESS, "ethereum", makeChainData(), {
        weights: {
          onChainActivity: 0.5,
          defiParticipation: 0.5,
          identity: 0.5,
          riskSignals: 0.5,
        },
      })
    ).toThrow("must sum to 1.0");
  });

  it("scores identity correctly with ENS and attestations", () => {
    const withIdentity = computeReputationScore(
      BASE_ADDRESS,
      "ethereum",
      makeChainData({
        identitySignals: [
          { type: "ens", value: "user.eth", source: "ENS" },
          { type: "attestation", value: "s1", source: "EAS:0x1" },
          { type: "attestation", value: "s2", source: "EAS:0x2" },
        ],
      })
    );

    expect(withIdentity.factors.identity.score).toBe(70); // 50 ENS + 20 attestations
  });

  it("caps defi score at 100", () => {
    const result = computeReputationScore(
      BASE_ADDRESS,
      "ethereum",
      makeChainData({
        defiProtocols: ["a", "b", "c", "d", "e", "f"],
        hasLendingPositions: true,
        hasLpPositions: true,
        hasStaking: true,
      })
    );

    expect(result.factors.defiParticipation.score).toBe(100);
  });
});
