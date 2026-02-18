const KNOWN_DEFI_PROTOCOLS: Record<string, string> = {
  // Aave V3
  "0x87870bca3f3fd6335c3f4ce8392d69350b4fa4e2": "aave-v3",
  "0x794a61358d6845594f94dc1db02a252b5b4814ad": "aave-v3-polygon",
  // Compound V3
  "0xc3d688b66703497daa19211eedff47f25384cdc3": "compound-v3",
  // Uniswap V3 Router
  "0xe592427a0aece92de3edee1f18e0157c05861564": "uniswap-v3",
  "0x68b3465833fb72a70ecdf485e0e4c7bd8665fc45": "uniswap-v3-router2",
  // Lido
  "0xae7ab96520de3a18e5e111b5eaab095312d7fe84": "lido",
  // Curve
  "0xbebc44782c7db0a1a60cb6fe97d0b483032ff1c7": "curve-3pool",
  // 1inch
  "0x1111111254eeb25477b68fb85ed929f73a960582": "1inch-v5",
};

export interface DefiAnalysis {
  readonly protocols: readonly string[];
  readonly hasLendingPositions: boolean;
  readonly hasLpPositions: boolean;
  readonly hasStaking: boolean;
}

export function analyzeDefiInteractions(
  contractAddresses: readonly string[]
): DefiAnalysis {
  const normalizedAddresses = contractAddresses.map((a) => a.toLowerCase());
  const matchedProtocols = new Set<string>();

  for (const addr of normalizedAddresses) {
    const protocol = KNOWN_DEFI_PROTOCOLS[addr];
    if (protocol) {
      matchedProtocols.add(protocol);
    }
  }

  const protocolList = [...matchedProtocols];

  return {
    protocols: protocolList,
    hasLendingPositions: protocolList.some(
      (p) => p.startsWith("aave") || p.startsWith("compound")
    ),
    hasLpPositions: protocolList.some(
      (p) => p.startsWith("uniswap") || p.startsWith("curve")
    ),
    hasStaking: protocolList.some((p) => p === "lido"),
  };
}
