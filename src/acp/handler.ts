import type { ReputationScore } from "../scoring/types.js";
import { computeReputationScore } from "../scoring/engine.js";
import { detectChain, isEvmChain } from "../chains/detector.js";
import type { ChainAdapter } from "../chains/types.js";
import { validateAddress } from "../utils/address.js";
import { TtlCache } from "../utils/cache.js";
import { parseServiceRequirement } from "./schemas.js";

export interface AcpJobLike {
  readonly id: number;
  readonly phase: number;
  readonly context: Record<string, unknown>;
  accept(reason?: string): Promise<unknown>;
  reject(reason?: string): Promise<unknown>;
  respond(accept: boolean, reason?: string): Promise<unknown>;
  deliver(deliverable: Record<string, unknown>): Promise<unknown>;
}

export interface AcpMemoLike {
  readonly content: string;
}

export interface JobHandlerDeps {
  readonly evmAdapters: ReadonlyMap<string, ChainAdapter>;
  readonly solanaAdapter: ChainAdapter;
  readonly cache: TtlCache<ReputationScore>;
}

// AcpJobPhases from the library
const PHASE_REQUEST = 0;
const PHASE_NEGOTIATION = 1;
const PHASE_TRANSACTION = 2;

export async function handleNewTask(
  job: AcpJobLike,
  deps: JobHandlerDeps,
  memo?: AcpMemoLike
): Promise<void> {
  const phase = job.phase;

  if (phase === PHASE_REQUEST) {
    await handleRequest(job, memo);
  } else if (phase === PHASE_NEGOTIATION) {
    await handleNegotiation(job);
  } else if (phase === PHASE_TRANSACTION) {
    await handleTransaction(job, deps);
  } else {
    console.warn(`Job ${job.id}: unrecognized phase ${phase}, ignoring`);
  }
}

async function handleRequest(
  job: AcpJobLike,
  memo?: AcpMemoLike
): Promise<void> {
  const content = memo?.content ?? JSON.stringify(job.context);
  let parsed: ReturnType<typeof parseServiceRequirement>;

  try {
    const data = typeof content === "string" ? JSON.parse(content) : content;
    parsed = parseServiceRequirement(data);
  } catch {
    parsed = parseServiceRequirement(job.context);
  }

  if (!parsed) {
    await job.reject("Invalid request: wallet_address is required");
    return;
  }

  const { valid } = validateAddress(parsed.wallet_address);
  if (!valid) {
    await job.reject(
      `Invalid address format: ${parsed.wallet_address}`
    );
    return;
  }

  await job.accept("Request accepted. Processing wallet reputation score.");
}

async function handleNegotiation(job: AcpJobLike): Promise<void> {
  // Fixed price service — auto-accept negotiation
  await job.respond(true, "Terms accepted — fixed price service.");
}

async function handleTransaction(
  job: AcpJobLike,
  deps: JobHandlerDeps
): Promise<void> {
  const requirement = parseServiceRequirement(job.context);
  if (!requirement) {
    await job.reject("Cannot parse job context for transaction");
    return;
  }

  const address = requirement.wallet_address;
  const chain = detectChain(address, requirement.chain_hint);

  if (chain === "unknown") {
    await job.reject(`Unsupported address or chain: ${address}`);
    return;
  }

  // Check cache
  const cacheKey = `${chain}:${address.toLowerCase()}`;
  const cached = deps.cache.get(cacheKey);
  if (cached) {
    await job.deliver(scoreToDeliverable(cached));
    return;
  }

  // Get appropriate adapter
  const adapter = isEvmChain(chain)
    ? deps.evmAdapters.get(chain)
    : deps.solanaAdapter;

  if (!adapter) {
    await job.reject(`No adapter available for chain: ${chain}`);
    return;
  }

  try {
    const chainData = await adapter.fetchChainData(address);
    const score = computeReputationScore(address, chain, chainData);

    deps.cache.set(cacheKey, score);

    await job.deliver(scoreToDeliverable(score));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    await job.reject(`Failed to compute reputation score: ${message}`);
  }
}

function scoreToDeliverable(
  score: ReputationScore
): Record<string, unknown> {
  return {
    wallet_address: score.address,
    chain: score.chain,
    reputation_score: score.overallScore,
    risk_level: score.riskLevel,
    factors: score.factors,
    analyzed_at: score.analyzedAt,
  };
}

export async function handleEvaluate(job: AcpJobLike): Promise<void> {
  // As a provider, we auto-accept evaluation
  // The evaluator (buyer-side) decides if the deliverable meets requirements
  console.info(`Job ${job.id} entered evaluation phase`);
}
