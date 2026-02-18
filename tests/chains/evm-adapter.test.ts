import { describe, it, expect, vi } from "vitest";
import { createEvmAdapter, type EtherscanTx } from "../../src/chains/evm/adapter.js";

const VALID_ADDRESS = "0x1234567890abcdef1234567890abcdef12345678";
const NOW = Date.now();
const ONE_DAY_SEC = 86400;

function makeTx(overrides: Partial<EtherscanTx> = {}): EtherscanTx {
  return {
    hash: "0xabc",
    timeStamp: String(Math.floor((NOW - 30 * ONE_DAY_SEC * 1000) / 1000)),
    to: "0xae7ab96520de3a18e5e111b5eaab095312d7fe84", // Lido
    from: VALID_ADDRESS,
    value: "1000000000000000000", // 1 ETH
    isError: "0",
    ...overrides,
  };
}

function buildDeps(txs: readonly EtherscanTx[] = [makeTx()]) {
  return {
    etherscanFetcher: {
      fetchTransactions: vi.fn().mockResolvedValue(txs),
    },
    ensLookup: vi.fn().mockResolvedValue(null),
    easLookup: vi.fn().mockResolvedValue([]),
  };
}

describe("EvmAdapter", () => {
  it("supports EVM addresses", () => {
    const adapter = createEvmAdapter("ethereum", buildDeps());
    expect(adapter.supportsAddress(VALID_ADDRESS)).toBe(true);
    expect(adapter.supportsAddress("invalid")).toBe(false);
  });

  it("returns empty data for wallet with no transactions", async () => {
    const deps = buildDeps([]);
    const adapter = createEvmAdapter("ethereum", deps);

    const data = await adapter.fetchChainData(VALID_ADDRESS);

    expect(data.txCount).toBe(0);
    expect(data.walletAge).toBe(0);
    expect(data.defiProtocols).toEqual([]);
  });

  it("computes wallet age from earliest transaction", async () => {
    const thirtyDaysAgo = Math.floor(
      (NOW - 30 * ONE_DAY_SEC * 1000) / 1000
    );
    const deps = buildDeps([makeTx({ timeStamp: String(thirtyDaysAgo) })]);
    const adapter = createEvmAdapter("ethereum", deps);

    const data = await adapter.fetchChainData(VALID_ADDRESS);

    expect(data.walletAge).toBeGreaterThanOrEqual(29);
    expect(data.walletAge).toBeLessThanOrEqual(31);
  });

  it("detects DeFi protocols from contract interactions", async () => {
    const lidoAddress = "0xae7ab96520de3a18e5e111b5eaab095312d7fe84";
    const deps = buildDeps([makeTx({ to: lidoAddress })]);
    const adapter = createEvmAdapter("ethereum", deps);

    const data = await adapter.fetchChainData(VALID_ADDRESS);

    expect(data.defiProtocols).toContain("lido");
    expect(data.hasStaking).toBe(true);
  });

  it("includes ENS identity signal when present", async () => {
    const deps = buildDeps();
    deps.ensLookup.mockResolvedValue("vitalik.eth");
    const adapter = createEvmAdapter("ethereum", deps);

    const data = await adapter.fetchChainData(VALID_ADDRESS);

    expect(data.identitySignals).toContainEqual({
      type: "ens",
      value: "vitalik.eth",
      source: "ENS",
    });
  });

  it("includes EAS attestation signals", async () => {
    const deps = buildDeps();
    deps.easLookup.mockResolvedValue([
      {
        schemaId: "0xschema123",
        attester: "0xattester1234567890",
        time: NOW,
      },
    ]);
    const adapter = createEvmAdapter("ethereum", deps);

    const data = await adapter.fetchChainData(VALID_ADDRESS);

    expect(data.identitySignals).toContainEqual({
      type: "attestation",
      value: "0xschema123",
      source: "EAS:0xattester",
    });
  });

  it("counts unique contracts and active days", async () => {
    const day1 = Math.floor((NOW - 5 * ONE_DAY_SEC * 1000) / 1000);
    const day2 = Math.floor((NOW - 3 * ONE_DAY_SEC * 1000) / 1000);

    const deps = buildDeps([
      makeTx({ timeStamp: String(day1), to: "0x0000000000000000000000000000000000000001" }),
      makeTx({ timeStamp: String(day2), to: "0x0000000000000000000000000000000000000002" }),
    ]);
    const adapter = createEvmAdapter("ethereum", deps);

    const data = await adapter.fetchChainData(VALID_ADDRESS);

    expect(data.txCount).toBe(2);
    expect(data.uniqueContractsInteracted).toBe(2);
    expect(data.activeDays).toBe(2);
  });
});
