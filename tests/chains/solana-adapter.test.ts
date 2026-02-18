import { describe, it, expect, vi } from "vitest";
import {
  createSolanaAdapter,
  type SolanaTransaction,
} from "../../src/chains/solana/adapter.js";

const VALID_SOL_ADDRESS = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const NOW = Date.now();
const ONE_DAY_SEC = 86400;

function makeSolanaTx(
  overrides: Partial<SolanaTransaction> = {}
): SolanaTransaction {
  return {
    signature: "abc123",
    blockTime: Math.floor((NOW - 15 * ONE_DAY_SEC * 1000) / 1000),
    err: null,
    programIds: [],
    ...overrides,
  };
}

function buildDeps(txs: readonly SolanaTransaction[] = [makeSolanaTx()]) {
  return {
    fetchTransactions: vi.fn().mockResolvedValue(txs),
    fetchSolBalance: vi.fn().mockResolvedValue(10),
  };
}

describe("SolanaAdapter", () => {
  it("supports Solana addresses", () => {
    const adapter = createSolanaAdapter(buildDeps());
    expect(adapter.supportsAddress(VALID_SOL_ADDRESS)).toBe(true);
    expect(
      adapter.supportsAddress(
        "0x1234567890abcdef1234567890abcdef12345678"
      )
    ).toBe(false);
  });

  it("returns empty data for wallet with no transactions", async () => {
    const deps = buildDeps([]);
    const adapter = createSolanaAdapter(deps);

    const data = await adapter.fetchChainData(VALID_SOL_ADDRESS);

    expect(data.txCount).toBe(0);
    expect(data.walletAge).toBe(0);
  });

  it("computes wallet age from earliest transaction", async () => {
    const fifteenDaysAgo = Math.floor(
      (NOW - 15 * ONE_DAY_SEC * 1000) / 1000
    );
    const deps = buildDeps([makeSolanaTx({ blockTime: fifteenDaysAgo })]);
    const adapter = createSolanaAdapter(deps);

    const data = await adapter.fetchChainData(VALID_SOL_ADDRESS);

    expect(data.walletAge).toBeGreaterThanOrEqual(14);
    expect(data.walletAge).toBeLessThanOrEqual(16);
  });

  it("detects Solana DeFi protocols", async () => {
    const marinadeProgram = "MarBmsSgKXdrN1egZf5sqe1TMai9K1rChYNDJgjq7aD";
    const deps = buildDeps([
      makeSolanaTx({ programIds: [marinadeProgram] }),
    ]);
    const adapter = createSolanaAdapter(deps);

    const data = await adapter.fetchChainData(VALID_SOL_ADDRESS);

    expect(data.defiProtocols).toContain("marinade");
    expect(data.hasStaking).toBe(true);
  });

  it("calculates volume from SOL balance", async () => {
    const deps = buildDeps();
    deps.fetchSolBalance.mockResolvedValue(100);
    const adapter = createSolanaAdapter(deps);

    const data = await adapter.fetchChainData(VALID_SOL_ADDRESS);

    expect(data.totalVolumeUsd).toBe(15000); // 100 * 150
  });

  it("counts unique programs and active days", async () => {
    const day1 = Math.floor((NOW - 5 * ONE_DAY_SEC * 1000) / 1000);
    const day2 = Math.floor((NOW - 3 * ONE_DAY_SEC * 1000) / 1000);

    const deps = buildDeps([
      makeSolanaTx({ blockTime: day1, programIds: ["prog1"] }),
      makeSolanaTx({ blockTime: day2, programIds: ["prog2"] }),
    ]);
    const adapter = createSolanaAdapter(deps);

    const data = await adapter.fetchChainData(VALID_SOL_ADDRESS);

    expect(data.txCount).toBe(2);
    expect(data.uniqueContractsInteracted).toBe(2);
    expect(data.activeDays).toBe(2);
  });
});
