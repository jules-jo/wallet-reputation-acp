import { z } from "zod";
import "dotenv/config";

const configSchema = z.object({
  walletPrivateKey: z.string().min(1, "WALLET_PRIVATE_KEY is required"),
  sessionEntityKeyId: z.string().min(1, "SESSION_ENTITY_KEY_ID is required"),
  agentWalletAddress: z.string().min(1, "AGENT_WALLET_ADDRESS is required"),
  rpcUrl: z.string().url("RPC_URL must be a valid URL"),

  etherscanApiKey: z.string().min(1, "ETHERSCAN_API_KEY is required"),
  alchemyApiKey: z.string().default(""),
  heliusApiKey: z.string().default(""),

  cacheTtlSeconds: z.coerce.number().int().positive().default(3600),
  logLevel: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export type Config = z.infer<typeof configSchema>;

export function loadConfig(): Config {
  return configSchema.parse({
    walletPrivateKey: process.env.WALLET_PRIVATE_KEY,
    sessionEntityKeyId: process.env.SESSION_ENTITY_KEY_ID,
    agentWalletAddress: process.env.AGENT_WALLET_ADDRESS,
    rpcUrl: process.env.RPC_URL,

    etherscanApiKey: process.env.ETHERSCAN_API_KEY,
    alchemyApiKey: process.env.ALCHEMY_API_KEY,
    heliusApiKey: process.env.HELIUS_API_KEY,

    cacheTtlSeconds: process.env.CACHE_TTL_SECONDS,
    logLevel: process.env.LOG_LEVEL,
  });
}
