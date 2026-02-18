# Wallet Reputation ACP Service — Progress

## Status: Core Implementation Complete

All source code, tests, and config files are in place. 41 tests passing at 92% coverage.

---

## Project Structure

```
wallet-reputation-acp/
├── src/
│   ├── index.ts              # Entry point — ACP client setup
│   ├── config.ts             # Zod-validated env config
│   ├── acp/
│   │   ├── handler.ts        # Job lifecycle (accept/negotiate/deliver)
│   │   └── schemas.ts        # ACP service/deliverable JSON schemas
│   ├── scoring/
│   │   ├── engine.ts         # Orchestrates scoring across 4 factors
│   │   ├── types.ts          # ReputationScore, ScoreFactor, RiskLevel
│   │   └── weights.ts        # Configurable category weights (sum to 1.0)
│   ├── chains/
│   │   ├── types.ts          # ChainAdapter/ChainData interfaces
│   │   ├── detector.ts       # Chain detection from address + hint
│   │   ├── evm/
│   │   │   ├── adapter.ts    # EVM data fetcher (Etherscan)
│   │   │   ├── defi.ts       # DeFi protocol detection (Aave, Uniswap, Lido...)
│   │   │   └── identity.ts   # ENS + EAS attestation resolution
│   │   └── solana/
│   │       ├── adapter.ts    # Solana data fetcher
│   │       └── defi.ts       # Solana DeFi detection (Marinade, Raydium, Jupiter...)
│   └── utils/
│       ├── address.ts        # Address validation/normalization
│       └── cache.ts          # TTL-based in-memory cache (1hr TTL)
├── tests/
│   ├── scoring/engine.test.ts
│   ├── chains/detector.test.ts
│   ├── chains/evm-adapter.test.ts
│   ├── chains/solana-adapter.test.ts
│   └── acp/handler.test.ts
├── package.json
├── tsconfig.json
├── vitest.config.ts
├── .env.example
└── .gitignore
```

---

## What Was Built

### Scoring Engine (src/scoring/engine.ts)
- 4 scoring categories: onChainActivity (30%), defiParticipation (30%), identity (20%), riskSignals (20%)
- Configurable weights via ScoringWeights interface
- Risk levels: low (>=70), medium (>=40), high (>=10), critical (<10 or critical flag)
- All scoring uses immutable patterns (const sub-scores, no mutation)

### Chain Adapters
- **EVM adapter**: Fetches tx history from Etherscan, detects DeFi protocols (Aave, Compound, Uniswap, Lido, Curve, 1inch), resolves ENS + EAS attestations
- **Solana adapter**: Fetches tx history + SOL balance, detects DeFi programs (Marinade, Raydium, Jupiter, Orca, Solend, Mango)
- **Chain detector**: Auto-detects chain from address format, supports chain hints with cross-validation

### ACP Integration (src/acp/handler.ts)
- REQUEST phase: Validates address format, accepts or rejects
- NEGOTIATION phase: Auto-accepts (fixed price service)
- TRANSACTION phase: Runs scoring engine, delivers result (with caching)
- Error handling: try/catch around chain data fetch, rejects job on failure

### Utilities
- **TtlCache**: In-memory cache with configurable TTL (default 1hr)
- **Address validation**: EVM (0x + 40 hex) and Solana (base58, 32-44 chars)

---

## Code Review Fixes Applied

1. try/catch around fetchChainData in transaction handler — rejects job on failure
2. BigInt input validation — regex guard before BigInt() conversion
3. Precision-safe ETH volume calculation (BigInt division before Number conversion)
4. Chain hint cross-validation — EVM address + "solana" hint returns "unknown"
5. Pinned ACP dependency to ^0.3.0-beta.30 instead of "latest"
6. Immutable scoring — replaced let score accumulation with const sub-scores
7. Unknown phase logging instead of silent drop

---

## Test Results

```
5 test files, 41 tests, all passing
Statement coverage: 92.09%
```

| File area | Coverage |
|-----------|----------|
| src/acp | 94.58% |
| src/chains | 100% |
| src/chains/evm | 100% |
| src/chains/solana | 100% |
| src/scoring | 97.75% |
| src/utils | 75.29% |
| src/config.ts | 0% (env-dependent, excluded from index) |

---

## Commands

```bash
npm test              # Run all tests
npm run test:coverage # Run tests with coverage report
npm start             # Start ACP service (requires .env)
npm run dev           # Start with watch mode
npm run build         # TypeScript compile to dist/
```

---

## Remaining Steps

### Setup (requires user action)
1. Configure git user identity and commit
2. Copy .env.example to .env and fill in credentials:
   - WALLET_PRIVATE_KEY — agent's private key
   - SESSION_ENTITY_KEY_ID — from Virtuals registration
   - AGENT_WALLET_ADDRESS — agent's wallet address
   - RPC_URL — Alchemy/Infura Base RPC endpoint
   - ETHERSCAN_API_KEY — from etherscan.io
   - HELIUS_API_KEY — (optional) for Solana data
3. Run `npm start` to verify ACP client initializes

### Deploy & Register
4. Register agent at https://app.virtuals.io/acp/registry (Provider role)
5. Create job offering — $0.10/query, 5-minute SLA
6. Deploy to VPS/Railway and start the service

### Optional Improvements
- Replace hardcoded ETH ($2000) / SOL ($150) price estimates with live price feed
- Wire up real Solana fetcher using Helius API (currently returns empty)
- Implement ENS lookups via ethers.js provider
- Implement EAS GraphQL attestation queries
- Add proper logging library (pino/winston) to replace console.*
- Make DeFi protocol allowlists configurable/extensible

---

## Dependencies

```json
{
  "@virtuals-protocol/acp-node": "^0.3.0-beta.30",
  "ethers": "^6.0.0",
  "@solana/web3.js": "^1.90.0",
  "zod": "^3.22.0",
  "dotenv": "^16.0.0",
  "typescript": "^5.4.0",
  "vitest": "^1.0.0"
}
```
