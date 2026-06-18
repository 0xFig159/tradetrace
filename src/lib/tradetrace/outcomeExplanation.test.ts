import { describe, expect, it } from "vite-plus/test";
import {
  createOutcomeExplanationBundleFromAggregate,
  serializeOutcomeExplanationBundle,
  verifyOutcomeExplanationBlob,
} from "./outcomeExplanation";
import type { DeepBookPredictAggregate, TraceObjectRefs } from "./types";
import { buildWalrusBlobUrl, WALRUS_TESTNET_AGGREGATOR_URL } from "./walrusUrl";

function aggregateWith(refs: TraceObjectRefs, settlementPrice?: string): DeepBookPredictAggregate {
  return {
    refs,
    sources: [],
    oracle: {
      oracleId: refs.oracleId,
      price: settlementPrice,
      settlementPrice,
      updatedAt: "2026-06-15T00:00:00.000Z",
    },
    vault: {},
    manager: { managerId: refs.managerId },
    positions: [
      {
        positionId: "position-1",
        direction: refs.direction,
        strike: refs.strike,
        payout: "0 DUSDC",
      },
    ],
    redeemedPositions: [{ positionId: "position-1", payout: "0 DUSDC" }],
    rangePositions: [],
    redeemedRanges: [],
    trades: [],
    history: [],
    raw: {
      oracle_state: null,
      oracle_prices: null,
      oracle_prices_latest: null,
      positions_minted: null,
      positions_redeemed: null,
      ranges_minted: null,
      ranges_redeemed: null,
      trades: null,
      manager_summary: null,
      positions_summary: null,
      vault_summary: null,
    },
  };
}

describe("createOutcomeExplanationBundleFromAggregate", () => {
  it("resolves an UP position as LOSS when settlement is at or below strike", () => {
    const bundle = createOutcomeExplanationBundleFromAggregate(
      aggregateWith(
        {
          managerId: "manager-1",
          oracleId: "oracle-1",
          strike: "150000",
          direction: "UP",
        },
        "148000",
      ),
      "2026-06-15T00:00:00.000Z",
    );

    expect(bundle.schema).toBe("tradetrace.outcome-explanation.v1");
    expect(bundle.outcome.status).toBe("LOSS");
    expect(bundle.settlement.settlementPrice).toBe("148000");
    expect(bundle.explanation.reasons.every((reason) => reason.evidenceRefs.length > 0)).toBe(true);
    expect(bundle.integrity.canonicalJsonHash).toHaveLength(64);
  });

  it("resolves a DOWN position as WIN when settlement is at or below strike", () => {
    const bundle = createOutcomeExplanationBundleFromAggregate(
      aggregateWith(
        {
          managerId: "manager-1",
          oracleId: "oracle-1",
          strike: "150000",
          direction: "DOWN",
        },
        "148000",
      ),
      "2026-06-15T00:00:00.000Z",
    );

    expect(bundle.outcome.status).toBe("WIN");
  });

  it("does not fabricate an outcome when settlement evidence is missing", () => {
    const bundle = createOutcomeExplanationBundleFromAggregate(
      aggregateWith({
        managerId: "manager-1",
        oracleId: "oracle-1",
        strike: "150000",
        direction: "UP",
      }),
      "2026-06-15T00:00:00.000Z",
    );

    expect(bundle.outcome.status).toBe("UNKNOWN");
    expect(bundle.explanation.reasons.map((reason) => reason.id)).toContain(
      "missing-settlement-price",
    );
  });

  it("verifies a Walrus blob only when canonical evidence hash matches", () => {
    const bundle = createOutcomeExplanationBundleFromAggregate(
      aggregateWith(
        {
          managerId: "manager-1",
          oracleId: "oracle-1",
          strike: "150000",
          direction: "UP",
        },
        "148000",
      ),
      "2026-06-15T00:00:00.000Z",
    );

    expect(
      verifyOutcomeExplanationBlob({
        bundle,
        blobText: serializeOutcomeExplanationBundle(bundle),
      }).verified,
    ).toBe(true);

    const tampered = { ...bundle, settlement: { ...bundle.settlement, settlementPrice: "151000" } };
    const verification = verifyOutcomeExplanationBlob({
      bundle,
      blobText: JSON.stringify(tampered),
    });

    expect(verification.verified).toBe(false);
    expect(verification.error).toContain("does not match");
  });
});

describe("buildWalrusBlobUrl", () => {
  it("builds the default Walrus Testnet aggregator read URL from a blob ID", () => {
    expect(buildWalrusBlobUrl({ blobId: "blob/with space" })).toBe(
      `${WALRUS_TESTNET_AGGREGATOR_URL}/v1/blobs/blob%2Fwith%20space`,
    );
  });

  it("uses a caller-provided aggregator URL without trailing slashes", () => {
    expect(buildWalrusBlobUrl({ blobId: "abc", aggregatorUrl: "https://example.com///" })).toBe(
      "https://example.com/v1/blobs/abc",
    );
  });
});
