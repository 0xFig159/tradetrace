import { createHash } from "node:crypto";
import type {
  DeepBookPredictAggregate,
  Direction,
  ExplanationReason,
  OutcomeExplanationBundle,
  OutcomeStatus,
  PositionSnapshot,
  TraceObjectRefs,
} from "./types";
import { unconfiguredWalrusReference } from "./evidenceBundle";

const DEFAULT_DISCLAIMERS = [
  "TradeTrace explains DeepBook Predict outcomes from evidence; it is not investment advice.",
  "Missing upstream fields produce UNKNOWN or incomplete evidence instead of fabricated results.",
];

type JsonLike = null | boolean | number | string | JsonLike[] | { [key: string]: JsonLike };

function canonicalize(value: unknown): JsonLike {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  if (Array.isArray(value)) return value.map((item) => canonicalize(item));
  if (typeof value === "object" && value) {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, item]) => item !== undefined)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, item]) => [key, canonicalize(item)]),
    );
  }
  return null;
}

export function canonicalJson(value: unknown) {
  return JSON.stringify(canonicalize(value));
}

export function sha256CanonicalJson(value: unknown) {
  return createHash("sha256").update(canonicalJson(value)).digest("hex");
}

export function sha256Text(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function outcomeEvidencePayload(
  bundle: Omit<OutcomeExplanationBundle, "integrity"> | OutcomeExplanationBundle,
) {
  const { integrity: _integrity, walrus: _walrus, ...payload } = bundle as OutcomeExplanationBundle;
  return payload;
}

export interface OutcomeBlobVerification {
  verified: boolean;
  expectedHash: string;
  actualHash?: string;
  algorithm: "sha256";
  error?: string;
}

export function verifyOutcomeExplanationBlob(input: {
  bundle: OutcomeExplanationBundle;
  blobText: string;
}): OutcomeBlobVerification {
  const expectedHash = input.bundle.integrity.canonicalJsonHash;
  try {
    const parsed = JSON.parse(input.blobText) as unknown;
    const actualHash =
      parsed && typeof parsed === "object" && !Array.isArray(parsed) && "integrity" in parsed
        ? sha256CanonicalJson(outcomeEvidencePayload(parsed as OutcomeExplanationBundle))
        : sha256CanonicalJson(parsed);
    return {
      verified: actualHash === expectedHash,
      expectedHash,
      actualHash,
      algorithm: "sha256",
      error:
        actualHash === expectedHash ? undefined : "Walrus blob hash does not match evidence hash",
    };
  } catch (error) {
    return {
      verified: false,
      expectedHash,
      actualHash: sha256Text(input.blobText),
      algorithm: "sha256",
      error: `Walrus blob is not valid JSON: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

function parseDecimal(value?: string) {
  if (!value) return undefined;
  const parsed = Number(value.replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : undefined;
}

function firstPosition(aggregate: DeepBookPredictAggregate) {
  return aggregate.positions[0] ?? aggregate.rangePositions[0];
}

function firstRedeemedPosition(aggregate: DeepBookPredictAggregate) {
  return aggregate.redeemedPositions[0] ?? aggregate.redeemedRanges[0];
}

function directionFromPosition(
  position?: PositionSnapshot,
  refs?: TraceObjectRefs,
): Direction | undefined {
  return refs?.direction ?? position?.direction;
}

function chooseSettlementPrice(aggregate: DeepBookPredictAggregate) {
  return (
    aggregate.oracle.settlementPrice ?? aggregate.oracle.price ?? aggregate.history.at(-1)?.price
  );
}

function choosePayout(aggregate: DeepBookPredictAggregate) {
  return (
    firstRedeemedPosition(aggregate)?.payout ??
    aggregate.trades.find((trade) => trade.payout)?.payout ??
    aggregate.trades.find((trade) => trade.quoteAmount)?.quoteAmount
  );
}

function determineBinaryStatus(input: {
  direction?: Direction;
  settlementPrice?: string;
  strike?: string;
}): OutcomeStatus {
  const settlement = parseDecimal(input.settlementPrice);
  const strike = parseDecimal(input.strike);
  if (!input.direction || settlement === undefined || strike === undefined) return "UNKNOWN";
  if (input.direction === "UP") return settlement > strike ? "WIN" : "LOSS";
  return settlement <= strike ? "WIN" : "LOSS";
}

function compareText(direction: Direction, settlementPrice: string, strike: string) {
  const settlement = parseDecimal(settlementPrice);
  const parsedStrike = parseDecimal(strike);
  if (settlement === undefined || parsedStrike === undefined)
    return "Settlement or strike is not numeric.";
  if (direction === "UP") {
    return settlement > parsedStrike
      ? "Settlement price was above the strike."
      : "Settlement price was at or below the strike.";
  }
  return settlement <= parsedStrike
    ? "Settlement price was at or below the strike."
    : "Settlement price was above the strike.";
}

function createReasons(input: {
  status: OutcomeStatus;
  direction?: Direction;
  settlementPrice?: string;
  strike?: string;
  payout?: string;
}): ExplanationReason[] {
  const reasons: ExplanationReason[] = [];

  if (!input.direction) {
    reasons.push({
      id: "missing-direction",
      text: "Direction is missing, so TradeTrace cannot determine whether UP or DOWN settlement rules apply.",
      evidenceRefs: ["instrument.direction"],
    });
  }
  if (!input.strike) {
    reasons.push({
      id: "missing-strike",
      text: "Strike is missing, so TradeTrace cannot compare the oracle settlement against the market key.",
      evidenceRefs: ["instrument.strike"],
    });
  }
  if (!input.settlementPrice) {
    reasons.push({
      id: "missing-settlement-price",
      text: "Oracle settlement price is missing, so TradeTrace will not fabricate a win/loss outcome.",
      evidenceRefs: ["settlement.settlementPrice"],
    });
  }

  if (input.direction && input.strike) {
    reasons.push({
      id: "binary-rule",
      text:
        input.direction === "UP"
          ? `UP position pays only when the settlement price is above ${input.strike}.`
          : `DOWN position pays when the settlement price is at or below ${input.strike}.`,
      evidenceRefs: ["instrument.direction", "instrument.strike", "protocol.binarySettlementRule"],
    });
  }
  if (input.settlementPrice) {
    reasons.push({
      id: "oracle-settlement",
      text: `Oracle settled at ${input.settlementPrice}.`,
      evidenceRefs: ["settlement.settlementPrice"],
    });
  }
  if (input.direction && input.settlementPrice && input.strike) {
    reasons.push({
      id: "strike-comparison",
      text: compareText(input.direction, input.settlementPrice, input.strike),
      evidenceRefs: ["settlement.settlementPrice", "instrument.strike"],
    });
    reasons.push({
      id: "deterministic-outcome",
      text: `Deterministic binary settlement rule resolves this position as ${input.status}.`,
      evidenceRefs: ["explanation.reasons.binary-rule", "explanation.reasons.strike-comparison"],
    });
  }
  reasons.push(
    input.payout
      ? {
          id: "redeem-payout",
          text: `Redeem payout evidence reports ${input.payout}.`,
          evidenceRefs: ["redemption.payout"],
        }
      : {
          id: "missing-redeem-payout",
          text: "Redeem payout evidence is not present; payout is left blank instead of inferred.",
          evidenceRefs: ["redemption.payout"],
        },
  );
  return reasons;
}

function evidenceEvents(
  aggregate: DeepBookPredictAggregate,
): OutcomeExplanationBundle["evidence"]["events"] {
  const minted = firstPosition(aggregate);
  const redeemed = firstRedeemedPosition(aggregate);
  const latestTrade = aggregate.trades.at(-1);
  const timestamp =
    minted?.timestamp ??
    aggregate.oracle.settledAt ??
    aggregate.oracle.updatedAt ??
    new Date().toISOString();
  const events: OutcomeExplanationBundle["evidence"]["events"] = [];

  if (minted) {
    events.push({
      type: minted.lowerStrike || minted.upperStrike ? "range_minted" : "position_minted",
      timestamp: minted.timestamp ?? timestamp,
      digest: minted.digest,
      fields: { ...minted },
    });
  }

  events.push({
    type: "oracle_prices_updated",
    timestamp: aggregate.oracle.updatedAt ?? timestamp,
    digest: aggregate.oracle.settlementDigest,
    fields: {
      oracleId: aggregate.oracle.oracleId,
      price: aggregate.oracle.price,
      settlementPrice: aggregate.oracle.settlementPrice,
      confidenceBps: aggregate.oracle.confidenceBps,
    },
  });

  if (aggregate.oracle.settlementPrice ?? aggregate.oracle.price) {
    events.push({
      type: "oracle_settled",
      timestamp: aggregate.oracle.settledAt ?? aggregate.oracle.updatedAt ?? timestamp,
      digest: aggregate.oracle.settlementDigest,
      fields: {
        oracleId: aggregate.oracle.oracleId,
        settlementPrice: aggregate.oracle.settlementPrice ?? aggregate.oracle.price,
      },
    });
  }

  if (redeemed ?? latestTrade) {
    events.push({
      type: redeemed?.lowerStrike || redeemed?.upperStrike ? "range_redeemed" : "position_redeemed",
      timestamp: redeemed?.timestamp ?? latestTrade?.timestamp ?? timestamp,
      digest: redeemed?.digest ?? latestTrade?.digest,
      fields: { ...(redeemed ?? latestTrade) },
    });
  }

  return events;
}

function inputFromRefs(refs: TraceObjectRefs): OutcomeExplanationBundle["input"] {
  return {
    txDigest: refs.txDigest,
    managerId: refs.managerId,
    oracleId: refs.oracleId,
    expiry: refs.expiry,
    strike: refs.strike,
    direction: refs.direction,
    redeemDigest: refs.redeemDigest,
    range:
      refs.lowerStrike && refs.upperStrike
        ? { lowerStrike: refs.lowerStrike, upperStrike: refs.upperStrike }
        : undefined,
  };
}

export function createOutcomeExplanationBundleFromAggregate(
  aggregate: DeepBookPredictAggregate,
  generatedAt = new Date().toISOString(),
): OutcomeExplanationBundle {
  const minted = firstPosition(aggregate);
  const redeemed = firstRedeemedPosition(aggregate);
  const direction = directionFromPosition(minted, aggregate.refs);
  const strike = aggregate.refs.strike ?? minted?.strike;
  const settlementPrice = chooseSettlementPrice(aggregate);
  const payout = choosePayout(aggregate);
  const status = determineBinaryStatus({ direction, settlementPrice, strike });
  const idSource = aggregate.refs.txDigest ?? aggregate.refs.managerId;
  const safeId = idSource.replace(/[^a-zA-Z0-9_-]/g, "_");

  const withoutIntegrity = {
    schema: "tradetrace.outcome-explanation.v1" as const,
    id: `explain-${safeId}-${generatedAt.replace(/[^0-9]/g, "").slice(0, 14)}`,
    generatedAt,
    input: inputFromRefs(aggregate.refs),
    outcome: {
      status,
      pnl: redeemed?.pnl ?? minted?.pnl,
      payout,
      quoteAsset: "DUSDC",
    },
    instrument: {
      type:
        aggregate.refs.lowerStrike || minted?.lowerStrike
          ? ("RANGE" as const)
          : ("BINARY" as const),
      oracleId: aggregate.oracle.oracleId,
      expiry: aggregate.refs.expiry ?? minted?.expiry,
      strike,
      direction,
      lowerStrike: aggregate.refs.lowerStrike ?? minted?.lowerStrike,
      upperStrike: aggregate.refs.upperStrike ?? minted?.upperStrike,
    },
    settlement: {
      oracleId: aggregate.oracle.oracleId,
      settlementPrice,
      settledAt: aggregate.oracle.settledAt ?? aggregate.oracle.updatedAt,
      settlementDigest: aggregate.oracle.settlementDigest,
    },
    explanation: {
      summary:
        status === "UNKNOWN"
          ? "TradeTrace cannot determine the outcome because required evidence is missing."
          : `This ${direction ?? "UNKNOWN"} position resolves to ${status} by comparing oracle settlement against strike.`,
      reasons: createReasons({ status, direction, settlementPrice, strike, payout }),
    },
    evidence: {
      sources: aggregate.sources,
      events: evidenceEvents(aggregate),
      raw: {
        refs: aggregate.refs,
        oracle: aggregate.oracle,
        positions: aggregate.positions,
        redeemedPositions: aggregate.redeemedPositions,
        rangePositions: aggregate.rangePositions,
        redeemedRanges: aggregate.redeemedRanges,
        trades: aggregate.trades,
        raw: aggregate.raw,
      },
    },
    walrus: unconfiguredWalrusReference(),
    disclaimers: DEFAULT_DISCLAIMERS,
  };

  return {
    ...withoutIntegrity,
    integrity: {
      canonicalJsonHash: sha256CanonicalJson(outcomeEvidencePayload(withoutIntegrity)),
      algorithm: "sha256",
    },
  };
}

export function serializeOutcomeExplanationBundle(bundle: OutcomeExplanationBundle) {
  return `${JSON.stringify(bundle, null, 2)}\n`;
}

export function createOutcomeExplanationDownload(bundle: OutcomeExplanationBundle) {
  return {
    filename: `${bundle.id}.tradetrace.outcome-explanation.json`,
    contentType: "application/json; charset=utf-8",
    body: serializeOutcomeExplanationBundle(bundle),
  };
}

export function assertOutcomeExplanationBundle(value: OutcomeExplanationBundle) {
  if (value.schema !== "tradetrace.outcome-explanation.v1") {
    throw new Error("Unsupported outcome explanation schema");
  }
  if (!value.id || !value.generatedAt || !value.input.oracleId) {
    throw new Error("Outcome explanation bundle is missing required identity fields");
  }
  for (const reason of value.explanation.reasons) {
    if (!reason.evidenceRefs.length) throw new Error(`Reason ${reason.id} has no evidence refs`);
  }
  return value;
}
