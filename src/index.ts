import {
  AcpClient,
  AcpContractClientV2,
  baseSepoliaAcpConfigV2,
} from "@virtuals-protocol/acp-node";
import type { Address } from "viem";
import { loadConfig } from "./config.js";
import { createEvmAdapter } from "./chains/evm/adapter.js";
import { createSolanaAdapter } from "./chains/solana/adapter.js";
import type { ChainAdapter } from "./chains/types.js";
import { TtlCache } from "./utils/cache.js";
import type { ReputationScore } from "./scoring/types.js";
import {
  handleNewTask,
  handleEvaluate,
  type JobHandlerDeps,
} from "./acp/handler.js";

async function main(): Promise<void> {
  const config = loadConfig();

  console.info("Building ACP contract client...");
  const acpContractClient = await AcpContractClientV2.build(
    config.walletPrivateKey as Address,
    Number(config.sessionEntityKeyId),
    config.agentWalletAddress as Address,
    baseSepoliaAcpConfigV2
  );

  // Build chain adapters
  const etherscanFetcher = {
    async fetchTransactions(address: string) {
      const url = `https://api.etherscan.io/api?module=account&action=txlist&address=${address}&sort=asc&apikey=${config.etherscanApiKey}`;
      const res = await fetch(url);
      const data = (await res.json()) as { result: unknown[] };
      return Array.isArray(data.result) ? data.result : [];
    },
  };

  const ensLookup = async (_address: string) => null;
  const easLookup = async (_address: string) =>
    [] as { schemaId: string; attester: string; time: number }[];

  const evmAdapters = new Map<string, ChainAdapter>();
  for (const chain of ["ethereum", "polygon", "arbitrum", "base"]) {
    evmAdapters.set(
      chain,
      createEvmAdapter(chain, {
        etherscanFetcher,
        ensLookup,
        easLookup,
      })
    );
  }

  const solanaFetcher = {
    async fetchTransactions(_address: string) {
      return [];
    },
    async fetchSolBalance(_address: string) {
      return 0;
    },
  };
  const solanaAdapter = createSolanaAdapter(solanaFetcher);

  const cache = new TtlCache<ReputationScore>(config.cacheTtlSeconds);

  const deps: JobHandlerDeps = {
    evmAdapters,
    solanaAdapter,
    cache,
  };

  const acpClient = new AcpClient({
    acpContractClient,
    onNewTask: (job, memo) => {
      handleNewTask(job, deps, memo).catch((err) => {
        console.error(`Error handling job ${job.id}:`, err);
      });
    },
    onEvaluate: (job) => {
      handleEvaluate(job).catch((err) => {
        console.error(`Error evaluating job ${job.id}:`, err);
      });
    },
  });

  console.info("Initializing ACP client...");
  await acpClient.init();
  console.info(
    "Wallet Reputation ACP service is running. Waiting for jobs..."
  );
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
