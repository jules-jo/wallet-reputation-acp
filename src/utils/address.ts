const EVM_ADDRESS_REGEX = /^0x[0-9a-fA-F]{40}$/;
const SOLANA_ADDRESS_REGEX = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function isEvmAddress(address: string): boolean {
  return EVM_ADDRESS_REGEX.test(address);
}

export function isSolanaAddress(address: string): boolean {
  if (!SOLANA_ADDRESS_REGEX.test(address)) return false;
  // Exclude strings that look like EVM addresses
  if (address.startsWith("0x")) return false;
  return true;
}

export function normalizeEvmAddress(address: string): string {
  if (!isEvmAddress(address)) {
    throw new Error(`Invalid EVM address: ${address}`);
  }
  return address.toLowerCase();
}

export function validateAddress(address: string): {
  valid: boolean;
  chain: "evm" | "solana" | "unknown";
} {
  if (isEvmAddress(address)) return { valid: true, chain: "evm" };
  if (isSolanaAddress(address)) return { valid: true, chain: "solana" };
  return { valid: false, chain: "unknown" };
}
