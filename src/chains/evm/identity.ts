import type { IdentitySignal } from "../types.js";

export interface EnsLookupFn {
  (address: string): Promise<string | null>;
}

export interface EasAttestationFn {
  (address: string): Promise<readonly EasAttestation[]>;
}

export interface EasAttestation {
  readonly schemaId: string;
  readonly attester: string;
  readonly time: number;
}

export async function resolveIdentitySignals(
  address: string,
  ensLookup: EnsLookupFn,
  easLookup: EasAttestationFn
): Promise<readonly IdentitySignal[]> {
  const signals: IdentitySignal[] = [];

  const [ensName, attestations] = await Promise.all([
    ensLookup(address).catch(() => null),
    easLookup(address).catch(() => [] as readonly EasAttestation[]),
  ]);

  if (ensName) {
    signals.push({
      type: "ens",
      value: ensName,
      source: "ENS",
    });
  }

  for (const att of attestations) {
    signals.push({
      type: "attestation",
      value: att.schemaId,
      source: `EAS:${att.attester.slice(0, 10)}`,
    });
  }

  return signals;
}
