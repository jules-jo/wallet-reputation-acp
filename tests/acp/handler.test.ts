import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  handleNewTask,
  handleEvaluate,
  type AcpJobLike,
  type JobHandlerDeps,
} from "../../src/acp/handler.js";
import type { ChainAdapter, ChainData } from "../../src/chains/types.js";
import { TtlCache } from "../../src/utils/cache.js";
import type { ReputationScore } from "../../src/scoring/types.js";

const VALID_EVM = "0x1234567890abcdef1234567890abcdef12345678";
const VALID_SOL = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";

function makeChainData(): ChainData {
  return {
    walletAge: 100,
    txCount: 50,
    uniqueContractsInteracted: 10,
    activeDays: 20,
    totalVolumeUsd: 5000,
    defiProtocols: ["aave-v3"],
    hasLendingPositions: true,
    hasLpPositions: false,
    hasStaking: false,
    identitySignals: [],
    riskFlags: [],
  };
}

function makeMockAdapter(chain: string): ChainAdapter {
  return {
    chain,
    supportsAddress: () => true,
    fetchChainData: vi.fn().mockResolvedValue(makeChainData()),
  };
}

function makeMockJob(overrides: Partial<AcpJobLike> = {}): AcpJobLike {
  return {
    id: 1,
    phase: 0,
    context: { wallet_address: VALID_EVM },
    accept: vi.fn().mockResolvedValue({}),
    reject: vi.fn().mockResolvedValue({}),
    respond: vi.fn().mockResolvedValue({}),
    deliver: vi.fn().mockResolvedValue({}),
    ...overrides,
  };
}

function makeDeps(): JobHandlerDeps {
  const evmAdapters = new Map<string, ChainAdapter>();
  evmAdapters.set("ethereum", makeMockAdapter("ethereum"));

  return {
    evmAdapters,
    solanaAdapter: makeMockAdapter("solana"),
    cache: new TtlCache<ReputationScore>(3600),
  };
}

describe("handleNewTask", () => {
  let deps: JobHandlerDeps;

  beforeEach(() => {
    deps = makeDeps();
  });

  describe("REQUEST phase (phase=0)", () => {
    it("accepts valid EVM address request", async () => {
      const job = makeMockJob({
        phase: 0,
        context: { wallet_address: VALID_EVM },
      });
      const memo = { content: JSON.stringify({ wallet_address: VALID_EVM }) };

      await handleNewTask(job, deps, memo);

      expect(job.accept).toHaveBeenCalledWith(
        expect.stringContaining("accepted")
      );
    });

    it("rejects request with invalid address", async () => {
      const job = makeMockJob({ phase: 0 });
      const memo = {
        content: JSON.stringify({ wallet_address: "invalid" }),
      };

      await handleNewTask(job, deps, memo);

      expect(job.reject).toHaveBeenCalledWith(
        expect.stringContaining("Invalid address")
      );
    });

    it("rejects request without wallet_address", async () => {
      const job = makeMockJob({ phase: 0, context: {} });
      const memo = { content: JSON.stringify({ foo: "bar" }) };

      await handleNewTask(job, deps, memo);

      expect(job.reject).toHaveBeenCalledWith(
        expect.stringContaining("wallet_address is required")
      );
    });

    it("falls back to job.context when memo parse fails", async () => {
      const job = makeMockJob({
        phase: 0,
        context: { wallet_address: VALID_EVM },
      });
      const memo = { content: "not-json" };

      await handleNewTask(job, deps, memo);

      expect(job.accept).toHaveBeenCalled();
    });
  });

  describe("NEGOTIATION phase (phase=1)", () => {
    it("auto-accepts negotiation", async () => {
      const job = makeMockJob({ phase: 1 });

      await handleNewTask(job, deps);

      expect(job.respond).toHaveBeenCalledWith(
        true,
        expect.stringContaining("fixed price")
      );
    });
  });

  describe("TRANSACTION phase (phase=2)", () => {
    it("fetches chain data and delivers score", async () => {
      const job = makeMockJob({
        phase: 2,
        context: { wallet_address: VALID_EVM },
      });

      await handleNewTask(job, deps);

      expect(job.deliver).toHaveBeenCalledWith(
        expect.objectContaining({
          wallet_address: VALID_EVM.toLowerCase(),
          chain: "ethereum",
          reputation_score: expect.any(Number),
          risk_level: expect.any(String),
        })
      );
    });

    it("uses cached score when available", async () => {
      const job = makeMockJob({
        phase: 2,
        context: { wallet_address: VALID_EVM },
      });

      // Prime the cache
      deps.cache.set(`ethereum:${VALID_EVM.toLowerCase()}`, {
        address: VALID_EVM.toLowerCase(),
        chain: "ethereum",
        overallScore: 85,
        riskLevel: "low",
        factors: {
          onChainActivity: { score: 80, details: {} },
          defiParticipation: { score: 90, details: {} },
          identity: { score: 70, details: {} },
          riskSignals: { score: 100, details: {} },
        },
        analyzedAt: new Date().toISOString(),
      });

      await handleNewTask(job, deps);

      expect(job.deliver).toHaveBeenCalledWith(
        expect.objectContaining({ reputation_score: 85 })
      );
      // Should not have called the adapter
      const adapter = deps.evmAdapters.get("ethereum")!;
      expect(adapter.fetchChainData).not.toHaveBeenCalled();
    });

    it("rejects unknown chain addresses", async () => {
      const job = makeMockJob({
        phase: 2,
        context: { wallet_address: "invalid-address" },
      });

      await handleNewTask(job, deps);

      expect(job.reject).toHaveBeenCalledWith(
        expect.stringContaining("Unsupported")
      );
    });

    it("handles Solana addresses", async () => {
      const job = makeMockJob({
        phase: 2,
        context: { wallet_address: VALID_SOL },
      });

      await handleNewTask(job, deps);

      expect(job.deliver).toHaveBeenCalledWith(
        expect.objectContaining({
          wallet_address: VALID_SOL,
          chain: "solana",
        })
      );
    });
  });
});

describe("handleEvaluate", () => {
  it("logs evaluation phase", async () => {
    const job = makeMockJob({ id: 42 });
    const consoleSpy = vi.spyOn(console, "info").mockImplementation(() => {});

    await handleEvaluate(job);

    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining("42")
    );
    consoleSpy.mockRestore();
  });
});
