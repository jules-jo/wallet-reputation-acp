import type { ChainAdapter, ChainData } from "../types.js";
import { isEvmAddress, normalizeEvmAddress } from "../../utils/address.js";
import { analyzeDefiInteractions } from "./defi.js";
import type { EnsLookupFn, EasAttestationFn } from "./identity.js";
import { resolveIdentitySignals } from "./identity.js";

export interface EtherscanTx {
  readonly hash: string;
  readonly timeStamp: string;
  readonly to: string;
  readonly from: string;
  readonly value: string;
  readonly isError: string;
}

export interface EtherscanFetcher {
  fetchTransactions(address: string): Promise<readonly EtherscanTx[]>;
}

export interface EvmAdapterDeps {
  readonly etherscanFetcher: EtherscanFetcher;
  readonly ensLookup: EnsLookupFn;
  readonly easLookup: EasAttestationFn;
}

export function createEvmAdapter(
  chain: string,
  deps: EvmAdapterDeps
): ChainAdapter {
  return {
    chain,

    supportsAddress(address: string): boolean {
      return isEvmAddress(address);
    },

    async fetchChainData(address: string): Promise<ChainData> {
      const normalizedAddress = normalizeEvmAddress(address);
      const txs = await deps.etherscanFetcher.fetchTransactions(
        normalizedAddress
      );

      if (txs.length === 0) {
        return buildEmptyChainData();
      }

      const timestamps = txs.map((tx) => Number(tx.timeStamp) * 1000);
      const earliestTx = Math.min(...timestamps);
      const walletAge = Math.floor(
        (Date.now() - earliestTx) / (1000 * 60 * 60 * 24)
      );

      const uniqueDays = new Set(
        timestamps.map((ts) => new Date(ts).toISOString().split("T")[0])
      );

      const contractAddresses = new Set<string>();
      let totalValueWei = 0n;

      for (const tx of txs) {
        if (tx.to && tx.to !== normalizedAddress) {
          contractAddresses.add(tx.to.toLowerCase());
        }
        if (tx.isError === "0" && /^\d+$/.test(tx.value)) {
          totalValueWei += BigInt(tx.value);
        }
      }

      const WEI_PER_ETH = 1_000_000_000_000_000_000n;
      const ETH_USD_ESTIMATE = 2000; // TODO: replace with live price feed
      const wholeEth = Number(totalValueWei / WEI_PER_ETH);
      const fractionalEth = Number(totalValueWei % WEI_PER_ETH) / 1e18;
      const totalVolumeUsd = (wholeEth + fractionalEth) * ETH_USD_ESTIMATE;

      const defiAnalysis = analyzeDefiInteractions([...contractAddresses]);

      const identitySignals = await resolveIdentitySignals(
        normalizedAddress,
        deps.ensLookup,
        deps.easLookup
      );

      return {
        walletAge,
        txCount: txs.length,
        uniqueContractsInteracted: contractAddresses.size,
        activeDays: uniqueDays.size,
        totalVolumeUsd,
        defiProtocols: defiAnalysis.protocols,
        hasLendingPositions: defiAnalysis.hasLendingPositions,
        hasLpPositions: defiAnalysis.hasLpPositions,
        hasStaking: defiAnalysis.hasStaking,
        identitySignals,
        riskFlags: [],
      };
    },
  };
}

function buildEmptyChainData(): ChainData {
  return {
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
  };
}
