import type { EvidenceBundle, OutcomeExplanationBundle, WalrusProofReference } from "./types";

export interface WalrusAdapter {
  publishEvidence(bundle: EvidenceBundle): Promise<WalrusProofReference>;
  publishOutcomeExplanation(bundle: OutcomeExplanationBundle): Promise<WalrusProofReference>;
}

export class UnconfiguredWalrusAdapter implements WalrusAdapter {
  async publishEvidence(_bundle: EvidenceBundle): Promise<WalrusProofReference> {
    return this.unconfigured();
  }

  async publishOutcomeExplanation(
    _bundle: OutcomeExplanationBundle,
  ): Promise<WalrusProofReference> {
    return this.unconfigured();
  }

  private unconfigured(): WalrusProofReference {
    return {
      adapter: "unconfigured",
      status: "not_configured",
      error:
        "Walrus adapter is not configured. Upload the JSON through a real Walrus flow, then attach and verify the blob hash.",
    };
  }
}
