import type { ChainAdapter, ChainData } from "../types.js";
import { isSolanaAddress } from "../../utils/address.js";
import { analyzeSolanaDefiInteractions } from "./defi.js";

export interface SolanaTransaction {
  readonly signature: string;
  readonly blockTime: number;
  readonly err: unknown | null;
  readonly programIds: readonly string[];
}

export interface SolanaFetcher {
  fetchTransactions(address: string): Promise<readonly SolanaTransaction[]>;
  fetchSolBalance(address: string): Promise<number>;
}

export function createSolanaAdapter(deps: SolanaFetcher): ChainAdapter {
  return {
    chain: "solana",

    supportsAddress(address: string): boolean {
      return isSolanaAddress(address);
    },

    async fetchChainData(address: string): Promise<ChainData> {
      const [txs, solBalance] = await Promise.all([
        deps.fetchTransactions(address),
        deps.fetchSolBalance(address),
      ]);

      if (txs.length === 0) {
        return buildEmptySolanaData();
      }

      const timestamps = txs.map((tx) => tx.blockTime * 1000);
      const earliestTx = Math.min(...timestamps);
      const walletAge = Math.floor(
        (Date.now() - earliestTx) / (1000 * 60 * 60 * 24)
      );

      const uniqueDays = new Set(
        timestamps.map((ts) => new Date(ts).toISOString().split("T")[0])
      );

      const allProgramIds = new Set<string>();
      for (const tx of txs) {
        for (const pid of tx.programIds) {
          allProgramIds.add(pid);
        }
      }

      // Rough SOL→USD estimate
      const totalVolumeUsd = solBalance * 150;

      const defiAnalysis = analyzeSolanaDefiInteractions([...allProgramIds]);

      return {
        walletAge,
        txCount: txs.length,
        uniqueContractsInteracted: allProgramIds.size,
        activeDays: uniqueDays.size,
        totalVolumeUsd,
        defiProtocols: defiAnalysis.protocols,
        hasLendingPositions: defiAnalysis.hasLendingPositions,
        hasLpPositions: defiAnalysis.hasLpPositions,
        hasStaking: defiAnalysis.hasStaking,
        identitySignals: [],
        riskFlags: [],
      };
    },
  };
}

function buildEmptySolanaData(): ChainData {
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
