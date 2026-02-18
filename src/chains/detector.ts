import { isEvmAddress, isSolanaAddress } from "../utils/address.js";

export type DetectedChain =
  | "ethereum"
  | "polygon"
  | "arbitrum"
  | "base"
  | "solana"
  | "unknown";

export function detectChain(
  address: string,
  hint?: string
): DetectedChain {
  if (hint && hint !== "auto") {
    const normalized = hint.toLowerCase();
    const validChains: DetectedChain[] = [
      "ethereum",
      "polygon",
      "arbitrum",
      "base",
      "solana",
    ];
    if (validChains.includes(normalized as DetectedChain)) {
      const hintedChain = normalized as DetectedChain;
      // Verify address format matches hinted chain family
      if (hintedChain === "solana" && !isSolanaAddress(address)) return "unknown";
      if (hintedChain !== "solana" && !isEvmAddress(address)) return "unknown";
      return hintedChain;
    }
  }

  if (isSolanaAddress(address)) return "solana";
  if (isEvmAddress(address)) return "ethereum";

  return "unknown";
}

export function isEvmChain(chain: DetectedChain): boolean {
  return ["ethereum", "polygon", "arbitrum", "base"].includes(chain);
}
