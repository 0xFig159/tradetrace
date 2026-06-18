export type TraceCaseKind = "profit_trade" | "loss_trade" | "lp_risk_change" | "live_trace";

export type Direction = "UP" | "DOWN";
export type OutcomeStatus = "WIN" | "LOSS" | "PARTIAL" | "UNKNOWN";
export type InstrumentType = "BINARY" | "RANGE";

export type DeepBookPredictResource =
  | "oracle_state"
  | "oracle_prices"
  | "oracle_prices_latest"
  | "positions_minted"
  | "positions_redeemed"
  | "ranges_minted"
  | "ranges_redeemed"
  | "trades"
  | "manager_summary"
  | "positions_summary"
  | "vault_summary";

export type TraceRiskLevel = "low" | "medium" | "high";

export interface TraceObjectRefs {
  managerId: string;
  oracleId: string;
  vaultId?: string;
  marketId?: string;
  predictId?: string;
  positionId?: string;
  txDigest?: string;
  redeemDigest?: string;
  expiry?: string;
  strike?: string;
  direction?: Direction;
  lowerStrike?: string;
  upperStrike?: string;
}

export interface DataSourceRef {
  resource: DeepBookPredictResource | "sui_rpc" | "walrus";
  url: string;
  fetchedAt: string;
  status: "fetched" | "failed";
  error?: string;
}

export interface OracleSnapshot {
  oracleId: string;
  symbol?: string;
  price?: string;
  confidenceBps?: number;
  updatedAt?: string;
  settlementPrice?: string;
  settledAt?: string;
  settlementDigest?: string;
}

export interface VaultSnapshot {
  vaultId?: string;
  totalCollateral?: string;
  totalDebt?: string;
  utilizationBps?: number;
  healthFactorBps?: number;
}

export interface ManagerSnapshot {
  managerId: string;
  ownerLabel?: string;
  strategy?: string;
  maxLeverageBps?: number;
}

export interface PositionSnapshot {
  positionId: string;
  side?: "long" | "short" | "lp";
  direction?: Direction;
  size?: string;
  entryPrice?: string;
  markPrice?: string;
  pnl?: string;
  payout?: string;
  stake?: string;
  leverageBps?: number;
  expiry?: string;
  strike?: string;
  lowerStrike?: string;
  upperStrike?: string;
  digest?: string;
  timestamp?: string;
}

export interface TradeSnapshot {
  digest: string;
  action?: "open" | "increase" | "decrease" | "close" | "settle" | "rebalance" | "mint" | "redeem";
  baseAmount?: string;
  quoteAmount?: string;
  executionPrice?: string;
  payout?: string;
  timestamp?: string;
}

export interface HistoryPoint {
  timestamp: string;
  label: string;
  price?: string;
  vaultHealthFactorBps?: number;
  utilizationBps?: number;
  digest?: string;
}

export interface DeepBookPredictAggregate {
  refs: TraceObjectRefs;
  sources: DataSourceRef[];
  oracle: OracleSnapshot;
  vault: VaultSnapshot;
  manager: ManagerSnapshot;
  positions: PositionSnapshot[];
  redeemedPositions: PositionSnapshot[];
  rangePositions: PositionSnapshot[];
  redeemedRanges: PositionSnapshot[];
  trades: TradeSnapshot[];
  history: HistoryPoint[];
  raw: Record<DeepBookPredictResource, unknown>;
}

export interface ReplayStep {
  id: string;
  title: string;
  phase: "market_state" | "user_action" | "vault_risk" | "settlement";
  timestamp: string;
  explanation: string;
  digest?: string;
  riskLevel: TraceRiskLevel;
  metrics: Record<string, string | number | boolean | null>;
}

export interface RiskSnapshot {
  level: TraceRiskLevel;
  healthFactorBps?: number;
  utilizationBps?: number;
  leverageBps?: number;
  notes: string[];
}

export interface WalrusProofReference {
  adapter: "walrus" | "unconfigured";
  blobId?: string;
  proofId?: string;
  objectId?: string;
  blobUrl?: string;
  storedAt?: string;
  verifiedAt?: string;
  status: "published" | "pending" | "failed" | "not_configured";
  error?: string;
}

export interface EvidenceBundle {
  schema: "tradetrace.evidence.v1";
  id: string;
  title: string;
  caseKind: TraceCaseKind;
  generatedAt: string;
  objectRefs: TraceObjectRefs;
  dataSources: DataSourceRef[];
  txDigests: string[];
  riskSnapshot: RiskSnapshot;
  replay: ReplayStep[];
  aggregate: DeepBookPredictAggregate;
  walrus: WalrusProofReference;
  disclaimers: string[];
}

export interface OutcomeExplanationInput {
  txDigest?: string;
  managerId?: string;
  oracleId?: string;
  expiry?: string;
  strike?: string;
  direction?: Direction;
  redeemDigest?: string;
  range?: {
    lowerStrike: string;
    upperStrike: string;
  };
}

export interface ExplanationReason {
  id: string;
  text: string;
  evidenceRefs: string[];
}

export interface OutcomeExplanationBundle {
  schema: "tradetrace.outcome-explanation.v1";
  id: string;
  generatedAt: string;
  input: OutcomeExplanationInput;
  outcome: {
    status: OutcomeStatus;
    pnl?: string;
    payout?: string;
    quoteAsset?: string;
  };
  instrument: {
    type: InstrumentType;
    oracleId: string;
    expiry?: string;
    strike?: string;
    direction?: Direction;
    lowerStrike?: string;
    upperStrike?: string;
  };
  settlement: {
    oracleId: string;
    settlementPrice?: string;
    settledAt?: string;
    settlementDigest?: string;
  };
  explanation: {
    summary: string;
    reasons: ExplanationReason[];
  };
  evidence: {
    sources: DataSourceRef[];
    events: Array<{
      type:
        | "position_minted"
        | "position_redeemed"
        | "range_minted"
        | "range_redeemed"
        | "oracle_prices_updated"
        | "oracle_settled";
      timestamp?: string;
      digest?: string;
      fields: Record<string, unknown>;
    }>;
    raw: Record<string, unknown>;
  };
  integrity: {
    canonicalJsonHash: string;
    algorithm: "sha256";
  };
  walrus: WalrusProofReference;
  disclaimers: string[];
}

export interface ReplayCaseDefinition {
  id: string;
  title: string;
  kind: TraceCaseKind;
  summary: string;
  refs: TraceObjectRefs;
  aggregate: DeepBookPredictAggregate;
  replay: ReplayStep[];
  riskSnapshot: RiskSnapshot;
  walrus: WalrusProofReference;
}

export interface DeepBookPredictClientConfig {
  baseUrl?: string;
  suiRpcUrl?: string;
  fetcher?: typeof fetch;
  now?: () => Date;
}
