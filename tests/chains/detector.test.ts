import { describe, it, expect } from "vitest";
import { detectChain, isEvmChain } from "../../src/chains/detector.js";

describe("detectChain", () => {
  it("detects EVM address as ethereum by default", () => {
    expect(
      detectChain("0x1234567890abcdef1234567890abcdef12345678")
    ).toBe("ethereum");
  });

  it("detects Solana address", () => {
    expect(
      detectChain("7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU")
    ).toBe("solana");
  });

  it("returns unknown for invalid address", () => {
    expect(detectChain("invalid")).toBe("unknown");
  });

  it("uses chain hint when provided", () => {
    expect(
      detectChain("0x1234567890abcdef1234567890abcdef12345678", "polygon")
    ).toBe("polygon");
  });

  it("ignores invalid chain hint", () => {
    expect(
      detectChain("0x1234567890abcdef1234567890abcdef12345678", "fakechain")
    ).toBe("ethereum");
  });

  it("rejects hint when address format does not match chain family", () => {
    // EVM address with solana hint
    expect(
      detectChain("0x1234567890abcdef1234567890abcdef12345678", "solana")
    ).toBe("unknown");
    // Solana address with ethereum hint
    expect(
      detectChain("7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU", "ethereum")
    ).toBe("unknown");
  });

  it("ignores auto hint and auto-detects", () => {
    expect(
      detectChain("0x1234567890abcdef1234567890abcdef12345678", "auto")
    ).toBe("ethereum");
  });
});

describe("isEvmChain", () => {
  it("returns true for EVM chains", () => {
    expect(isEvmChain("ethereum")).toBe(true);
    expect(isEvmChain("polygon")).toBe(true);
    expect(isEvmChain("arbitrum")).toBe(true);
    expect(isEvmChain("base")).toBe(true);
  });

  it("returns false for non-EVM chains", () => {
    expect(isEvmChain("solana")).toBe(false);
    expect(isEvmChain("unknown")).toBe(false);
  });
});
