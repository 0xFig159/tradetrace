import type {
  DeepBookPredictAggregate,
  EvidenceBundle,
  ReplayCaseDefinition,
  ReplayStep,
  RiskSnapshot,
  WalrusProofReference,
} from "./types";

const DEFAULT_DISCLAIMERS = [
  "TradeTrace evidence bundles are replay/audit artifacts, not investment advice.",
  "Missing upstream fields are preserved in aggregate.raw instead of being fabricated.",
];

export function collectTxDigests(aggregate: DeepBookPredictAggregate, replay: ReplayStep[]) {
  return Array.from(
    new Set([
      ...aggregate.trades.map((trade) => trade.digest),
      ...aggregate.history.map((point) => point.digest).filter(Boolean),
      ...replay.map((step) => step.digest).filter(Boolean),
    ] as string[]),
  );
}

function latestTimestamp(aggregate: DeepBookPredictAggregate) {
  return (
    aggregate.history.at(-1)?.timestamp ??
    aggregate.trades.at(-1)?.timestamp ??
    aggregate.oracle.updatedAt ??
    new Date().toISOString()
  );
}

function riskLevelFromUtilization(utilizationBps?: number) {
  if (utilizationBps === undefined) return "medium" as const;
  if (utilizationBps >= 8_500) return "high" as const;
  if (utilizationBps >= 5_000) return "medium" as const;
  return "low" as const;
}

export function createReplayFromAggregate(aggregate: DeepBookPredictAggregate): ReplayStep[] {
  const timestamp = latestTimestamp(aggregate);
  const steps: ReplayStep[] = [
    {
      id: "market-state",
      title: "市场状态",
      phase: "market_state",
      timestamp,
      explanation: "从用户配置的 DeepBook Predict public server 读取 oracle / market 状态。",
      riskLevel:
        aggregate.oracle.confidenceBps && aggregate.oracle.confidenceBps > 100 ? "medium" : "low",
      metrics: {
        oracleId: aggregate.oracle.oracleId,
        symbol: aggregate.oracle.symbol ?? null,
        price: aggregate.oracle.price ?? null,
        confidenceBps: aggregate.oracle.confidenceBps ?? null,
      },
    },
    {
      id: "vault-risk",
      title: "Vault 风险状态",
      phase: "vault_risk",
      timestamp,
      explanation:
        "从 live vault payload 提取 utilization / health factor；缺失字段保留为空，不做填充。",
      riskLevel: riskLevelFromUtilization(aggregate.vault.utilizationBps),
      metrics: {
        vaultId: aggregate.vault.vaultId ?? null,
        utilizationBps: aggregate.vault.utilizationBps ?? null,
        healthFactorBps: aggregate.vault.healthFactorBps ?? null,
        totalCollateral: aggregate.vault.totalCollateral ?? null,
        totalDebt: aggregate.vault.totalDebt ?? null,
      },
    },
  ];

  const firstTrade = aggregate.trades[0];
  if (firstTrade) {
    steps.splice(1, 0, {
      id: "user-action",
      title: "用户 / keeper 动作",
      phase: "user_action",
      timestamp: firstTrade.timestamp ?? timestamp,
      explanation: "从 live trades payload 读取第一条可识别交易 digest。",
      digest: firstTrade.digest,
      riskLevel: "medium",
      metrics: {
        action: firstTrade.action ?? null,
        baseAmount: firstTrade.baseAmount ?? null,
        quoteAmount: firstTrade.quoteAmount ?? null,
        executionPrice: firstTrade.executionPrice ?? null,
      },
    });
  }

  const lastTrade = aggregate.trades.at(-1);
  if (lastTrade && lastTrade.digest !== firstTrade?.digest) {
    steps.push({
      id: "settlement",
      title: "结算 / 最新交易结果",
      phase: "settlement",
      timestamp: lastTrade.timestamp ?? timestamp,
      explanation: "从 live trades payload 读取最后一条可识别交易 digest 作为回放终点。",
      digest: lastTrade.digest,
      riskLevel: "medium",
      metrics: {
        action: lastTrade.action ?? null,
        baseAmount: lastTrade.baseAmount ?? null,
        quoteAmount: lastTrade.quoteAmount ?? null,
        executionPrice: lastTrade.executionPrice ?? null,
      },
    });
  }

  return steps;
}

export function createRiskSnapshotFromAggregate(aggregate: DeepBookPredictAggregate): RiskSnapshot {
  const utilizationBps = aggregate.vault.utilizationBps;
  return {
    level: riskLevelFromUtilization(utilizationBps),
    healthFactorBps: aggregate.vault.healthFactorBps,
    utilizationBps,
    leverageBps: aggregate.positions.find((position) => position.leverageBps !== undefined)
      ?.leverageBps,
    notes: [
      "Risk explanation is based only on fields returned by the configured live endpoint.",
      "TradeTrace does not infer missing market data or fabricate fallback values.",
    ],
  };
}

export function unconfiguredWalrusReference(): WalrusProofReference {
  return {
    adapter: "unconfigured",
    status: "not_configured",
    error: "Walrus adapter is not configured.",
  };
}

export function createEvidenceBundle(input: {
  id: string;
  title: string;
  caseKind: EvidenceBundle["caseKind"];
  aggregate: DeepBookPredictAggregate;
  replay: ReplayStep[];
  riskSnapshot: RiskSnapshot;
  walrus: WalrusProofReference;
  generatedAt?: string;
  disclaimers?: string[];
}): EvidenceBundle {
  return {
    schema: "tradetrace.evidence.v1",
    id: input.id,
    title: input.title,
    caseKind: input.caseKind,
    generatedAt: input.generatedAt ?? new Date().toISOString(),
    objectRefs: input.aggregate.refs,
    dataSources: input.aggregate.sources,
    txDigests: collectTxDigests(input.aggregate, input.replay),
    riskSnapshot: input.riskSnapshot,
    replay: input.replay,
    aggregate: input.aggregate,
    walrus: input.walrus,
    disclaimers: input.disclaimers ?? DEFAULT_DISCLAIMERS,
  };
}

export function createEvidenceBundleFromAggregate(
  aggregate: DeepBookPredictAggregate,
  generatedAt = new Date().toISOString(),
) {
  const safeManagerId = aggregate.refs.managerId.replace(/[^a-zA-Z0-9_-]/g, "_");
  return createEvidenceBundle({
    id: `trace-${safeManagerId}-${generatedAt.replace(/[^0-9]/g, "").slice(0, 14)}`,
    title: `Live DeepBook Predict trace: ${aggregate.refs.marketId}`,
    caseKind: "live_trace",
    aggregate,
    replay: createReplayFromAggregate(aggregate),
    riskSnapshot: createRiskSnapshotFromAggregate(aggregate),
    walrus: unconfiguredWalrusReference(),
    generatedAt,
  });
}

export function createEvidenceBundleFromCase(
  replayCase: ReplayCaseDefinition,
  generatedAt?: string,
) {
  return createEvidenceBundle({
    id: replayCase.id,
    title: replayCase.title,
    caseKind: replayCase.kind,
    aggregate: replayCase.aggregate,
    replay: replayCase.replay,
    riskSnapshot: replayCase.riskSnapshot,
    walrus: replayCase.walrus,
    generatedAt,
  });
}

export function serializeEvidenceBundle(bundle: EvidenceBundle) {
  return `${JSON.stringify(bundle, null, 2)}\n`;
}

export function createEvidenceDownload(bundle: EvidenceBundle) {
  return {
    filename: `${bundle.id}.tradetrace.evidence.json`,
    contentType: "application/json; charset=utf-8",
    body: serializeEvidenceBundle(bundle),
  };
}

export function assertEvidenceBundle(value: EvidenceBundle) {
  if (value.schema !== "tradetrace.evidence.v1") {
    throw new Error("Unsupported evidence schema");
  }
  if (
    !value.id ||
    !value.generatedAt ||
    !value.objectRefs.managerId ||
    !value.objectRefs.oracleId
  ) {
    throw new Error("Evidence bundle is missing required identity fields");
  }
  if (!Array.isArray(value.replay) || value.replay.length === 0) {
    throw new Error("Evidence bundle must contain at least one replay step");
  }
  return value;
}
