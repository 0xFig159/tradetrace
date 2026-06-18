import type {
  DataSourceRef,
  DeepBookPredictAggregate,
  DeepBookPredictClientConfig,
  DeepBookPredictResource,
  Direction,
  HistoryPoint,
  ManagerSnapshot,
  OracleSnapshot,
  PositionSnapshot,
  TraceObjectRefs,
  TradeSnapshot,
  VaultSnapshot,
} from "./types";

const DEFAULT_PUBLIC_SERVER = "";
const DEFAULT_SUI_RPC = "https://fullnode.testnet.sui.io:443";

const RESOURCE_PATHS: Record<DeepBookPredictResource, (refs: TraceObjectRefs) => string> = {
  oracle_state: (refs) => `/oracles/${encodeURIComponent(refs.oracleId)}/state`,
  oracle_prices: (refs) => `/oracles/${encodeURIComponent(refs.oracleId)}/prices`,
  oracle_prices_latest: (refs) => `/oracles/${encodeURIComponent(refs.oracleId)}/prices/latest`,
  positions_minted: () => "/positions/minted",
  positions_redeemed: () => "/positions/redeemed",
  ranges_minted: () => "/ranges/minted",
  ranges_redeemed: () => "/ranges/redeemed",
  trades: (refs) => `/trades/${encodeURIComponent(refs.oracleId)}`,
  manager_summary: (refs) => `/managers/${encodeURIComponent(refs.managerId)}/summary`,
  positions_summary: (refs) => `/managers/${encodeURIComponent(refs.managerId)}/positions/summary`,
  vault_summary: (refs) =>
    `/predicts/${encodeURIComponent(refs.predictId ?? refs.marketId ?? refs.managerId)}/vault/summary`,
};

function joinUrl(baseUrl: string, path: string, refs: TraceObjectRefs) {
  if (!baseUrl) throw new Error("DeepBook Predict public server URL is required");
  const url = new URL(`${baseUrl.replace(/\/$/, "")}${path}`);
  for (const [key, value] of Object.entries({
    manager_id: refs.managerId,
    oracle_id: refs.oracleId,
    expiry: refs.expiry,
    strike: refs.strike,
    direction: refs.direction,
    tx_digest: refs.txDigest,
    redeem_digest: refs.redeemDigest,
  })) {
    if (value) url.searchParams.set(key, value);
  }
  return url.toString();
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function pickString(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string") return value;
    if (typeof value === "number" || typeof value === "bigint") return String(value);
  }
  return undefined;
}

function pickNumber(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) {
      return Number(value);
    }
  }
  return undefined;
}

function pickDirection(record: Record<string, unknown>): Direction | undefined {
  if (typeof record.is_up === "boolean") return record.is_up ? "UP" : "DOWN";
  const raw = pickString(record, ["direction", "positionDirection", "position_direction", "side"]);
  const normalized = raw?.toUpperCase();
  if (normalized === "UP" || normalized === "LONG") return "UP";
  if (normalized === "DOWN" || normalized === "SHORT") return "DOWN";
  return undefined;
}

function arrayFromJson(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  const record = asRecord(value);
  for (const key of [
    "items",
    "data",
    "results",
    "positions",
    "ranges",
    "trades",
    "history",
    "events",
  ]) {
    const nested = record[key];
    if (Array.isArray(nested)) return nested;
  }
  return [];
}

function normalizeOracle(
  rawState: unknown,
  rawLatest: unknown,
  refs: TraceObjectRefs,
): OracleSnapshot {
  const state = asRecord(rawState);
  const stateOracle = asRecord(state.oracle);
  const stateLatestPrice = asRecord(state.latest_price);
  const latest = asRecord(rawLatest);
  const latestNested = asRecord(latest.price ?? latest.latest ?? latest.data);
  const merged = { ...state, ...stateOracle, ...stateLatestPrice, ...latestNested, ...latest };
  return {
    oracleId: pickString(merged, ["oracleId", "oracle_id", "id", "objectId"]) ?? refs.oracleId,
    symbol: pickString(merged, ["symbol", "pair", "market"]),
    price: pickString(merged, ["price", "value", "markPrice", "mark_price", "settlementPrice"]),
    settlementPrice: pickString(merged, ["settlementPrice", "settlement_price", "price", "value"]),
    confidenceBps: pickNumber(merged, ["confidenceBps", "confidence_bps", "confidence"]),
    updatedAt: pickString(merged, [
      "updatedAt",
      "updated_at",
      "timestamp",
      "createdAt",
      "checkpoint_timestamp_ms",
      "onchain_timestamp",
    ]),
    settledAt: pickString(merged, [
      "settledAt",
      "settled_at",
      "timestamp",
      "createdAt",
      "checkpoint_timestamp_ms",
    ]),
    settlementDigest: pickString(merged, [
      "settlementDigest",
      "settlement_digest",
      "digest",
      "txDigest",
    ]),
  };
}

function normalizeVault(raw: unknown, refs: TraceObjectRefs): VaultSnapshot {
  const record = asRecord(raw);
  return {
    vaultId: pickString(record, ["vaultId", "vault_id", "id", "objectId"]) ?? refs.vaultId,
    totalCollateral: pickString(record, ["totalCollateral", "total_collateral", "collateral"]),
    totalDebt: pickString(record, ["totalDebt", "total_debt", "debt"]),
    utilizationBps: pickNumber(record, ["utilizationBps", "utilization_bps", "utilization"]),
    healthFactorBps: pickNumber(record, ["healthFactorBps", "health_factor_bps", "healthFactor"]),
  };
}

function normalizeManager(raw: unknown, refs: TraceObjectRefs): ManagerSnapshot {
  const record = asRecord(raw);
  return {
    managerId: pickString(record, ["managerId", "manager_id", "id", "objectId"]) ?? refs.managerId,
    ownerLabel: pickString(record, ["ownerLabel", "owner", "owner_label"]),
    strategy: pickString(record, ["strategy", "name", "label"]),
    maxLeverageBps: pickNumber(record, ["maxLeverageBps", "max_leverage_bps", "maxLeverage"]),
  };
}

function normalizePosition(raw: unknown, refs: TraceObjectRefs, index: number): PositionSnapshot {
  const record = asRecord(raw);
  const direction = pickDirection(record);
  const positionId =
    pickString(record, ["positionId", "position_id", "id", "objectId", "rangeId", "range_id"]) ??
    refs.positionId ??
    `position-${index + 1}`;
  const legacySide = pickString(record, ["side"]);
  return {
    positionId,
    side:
      legacySide === "long" || legacySide === "short" || legacySide === "lp"
        ? legacySide
        : undefined,
    direction,
    size: pickString(record, ["size", "amount", "baseAmount", "base_amount", "quantity"]),
    entryPrice: pickString(record, ["entryPrice", "entry_price"]),
    markPrice: pickString(record, ["markPrice", "mark_price", "price"]),
    pnl: pickString(record, ["pnl", "pnlUsd", "pnl_usd", "profitLoss"]),
    payout: pickString(record, ["payout", "redeemPayout", "redeem_payout", "quoteAmount"]),
    stake: pickString(record, ["stake", "cost", "premium", "paid"]),
    leverageBps: pickNumber(record, ["leverageBps", "leverage_bps", "leverage"]),
    expiry: pickString(record, ["expiry", "expiresAt", "expires_at"]),
    strike: pickString(record, ["strike", "strikePrice", "strike_price"]),
    lowerStrike: pickString(record, ["lowerStrike", "lower_strike"]),
    upperStrike: pickString(record, ["upperStrike", "upper_strike"]),
    digest: pickString(record, ["digest", "txDigest", "tx_digest", "transactionDigest"]),
    timestamp: pickString(record, [
      "timestamp",
      "createdAt",
      "created_at",
      "checkpoint_timestamp_ms",
    ]),
  };
}

function normalizeTrade(raw: unknown, index: number): TradeSnapshot | null {
  const record = asRecord(raw);
  const digest = pickString(record, ["digest", "txDigest", "tx_digest", "transactionDigest"]);
  if (!digest) return null;
  const action = pickString(record, ["action", "type", "event"]);
  return {
    digest,
    action:
      action === "open" ||
      action === "increase" ||
      action === "decrease" ||
      action === "close" ||
      action === "settle" ||
      action === "rebalance" ||
      action === "mint" ||
      action === "redeem"
        ? action
        : undefined,
    baseAmount: pickString(record, ["baseAmount", "base_amount", "base"]),
    quoteAmount: pickString(record, ["quoteAmount", "quote_amount", "quote"]),
    executionPrice: pickString(record, ["executionPrice", "execution_price", "price"]),
    payout: pickString(record, ["payout", "redeemPayout", "redeem_payout"]),
    timestamp:
      pickString(record, ["timestamp", "createdAt", "created_at", "checkpoint_timestamp_ms"]) ??
      `trade-${index + 1}`,
  };
}

function normalizeHistoryPoint(raw: unknown, index: number): HistoryPoint {
  const record = asRecord(raw);
  return {
    timestamp:
      pickString(record, ["timestamp", "createdAt", "created_at", "time"]) ??
      new Date(0).toISOString(),
    label: pickString(record, ["label", "event", "action", "type"]) ?? `history ${index + 1}`,
    price: pickString(record, ["price", "oraclePrice", "oracle_price"]),
    vaultHealthFactorBps: pickNumber(record, [
      "vaultHealthFactorBps",
      "healthFactorBps",
      "health_factor_bps",
    ]),
    utilizationBps: pickNumber(record, ["utilizationBps", "utilization_bps", "utilization"]),
    digest: pickString(record, ["digest", "txDigest", "tx_digest"]),
  };
}

function filterForInput<T extends PositionSnapshot | TradeSnapshot>(
  items: T[],
  refs: TraceObjectRefs,
) {
  if (!refs.txDigest && !refs.redeemDigest && !refs.positionId) return items;
  return items.filter((item) => {
    const digest = "digest" in item ? item.digest : undefined;
    const positionId = "positionId" in item ? item.positionId : undefined;
    return (
      (refs.txDigest && digest === refs.txDigest) ||
      (refs.redeemDigest && digest === refs.redeemDigest) ||
      (refs.positionId && positionId === refs.positionId)
    );
  });
}

export class DeepBookPredictClient {
  private readonly baseUrl: string;
  private readonly suiRpcUrl: string;
  private readonly fetcher?: typeof fetch;
  private readonly now: () => Date;

  constructor(config: DeepBookPredictClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_PUBLIC_SERVER;
    this.suiRpcUrl = config.suiRpcUrl ?? DEFAULT_SUI_RPC;
    // ponytail: bind fetch to prevent "Illegal invocation" on Cloudflare Workers
    this.fetcher = (config.fetcher ?? globalThis.fetch).bind(undefined);
    this.now = config.now ?? (() => new Date());
  }

  getEndpoint(resource: DeepBookPredictResource, refs: TraceObjectRefs) {
    return joinUrl(this.baseUrl, RESOURCE_PATHS[resource](refs), refs);
  }

  async aggregate(refs: TraceObjectRefs): Promise<DeepBookPredictAggregate> {
    const resources: DeepBookPredictResource[] = [
      "oracle_state",
      "oracle_prices",
      "oracle_prices_latest",
      "positions_minted",
      "positions_redeemed",
      "ranges_minted",
      "ranges_redeemed",
      "trades",
      "manager_summary",
      "positions_summary",
      "vault_summary",
    ];
    const fetched = await Promise.all(
      resources.map((resource) => this.fetchResource(resource, refs)),
    );
    const raw = Object.fromEntries(fetched.map((item) => [item.resource, item.json])) as Record<
      DeepBookPredictResource,
      unknown
    >;

    const positions = [
      ...arrayFromJson(raw.positions_minted),
      ...arrayFromJson(raw.positions_summary),
    ].map((item, index) => normalizePosition(item, refs, index));
    const redeemedPositions = arrayFromJson(raw.positions_redeemed).map((item, index) =>
      normalizePosition(item, refs, index),
    );
    const rangePositions = arrayFromJson(raw.ranges_minted).map((item, index) =>
      normalizePosition(item, refs, index),
    );
    const redeemedRanges = arrayFromJson(raw.ranges_redeemed).map((item, index) =>
      normalizePosition(item, refs, index),
    );
    const trades = arrayFromJson(raw.trades)
      .map((item, index) => normalizeTrade(item, index))
      .filter((item): item is TradeSnapshot => Boolean(item));

    return {
      refs,
      sources: [...fetched.map((item) => item.source), ...this.suiRpcSource("fetched")],
      oracle: normalizeOracle(raw.oracle_state, raw.oracle_prices_latest, refs),
      vault: normalizeVault(raw.vault_summary, refs),
      manager: normalizeManager(raw.manager_summary, refs),
      positions: filterForInput(positions, refs),
      redeemedPositions: filterForInput(redeemedPositions, refs),
      rangePositions: filterForInput(rangePositions, refs),
      redeemedRanges: filterForInput(redeemedRanges, refs),
      trades: filterForInput(trades, refs),
      history: arrayFromJson(raw.oracle_prices).map((item, index) =>
        normalizeHistoryPoint(item, index),
      ),
      raw,
    };
  }

  private suiRpcSource(status: DataSourceRef["status"]): DataSourceRef[] {
    return [
      { resource: "sui_rpc", url: this.suiRpcUrl, fetchedAt: this.now().toISOString(), status },
    ];
  }

  private async fetchResource(resource: DeepBookPredictResource, refs: TraceObjectRefs) {
    const url = this.getEndpoint(resource, refs);
    const fetchedAt = this.now().toISOString();
    try {
      if (!this.fetcher) throw new Error("No fetch implementation available");
      const response = await this.fetcher(url, { headers: { accept: "application/json" } });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return {
        resource,
        json: await response.json(),
        source: { resource, url, fetchedAt, status: "fetched" as const },
      };
    } catch (error) {
      return {
        resource,
        json: null,
        source: {
          resource,
          url,
          fetchedAt,
          status: "failed" as const,
          error: error instanceof Error ? error.message : String(error),
        },
      };
    }
  }
}

export function createDeepBookPredictClient(config?: DeepBookPredictClientConfig) {
  return new DeepBookPredictClient(config);
}
