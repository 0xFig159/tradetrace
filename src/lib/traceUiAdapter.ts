import type {
  EvidenceBundle as UiEvidenceBundle,
  RiskSnapshotItem,
  TraceCase as UiTraceCase,
  TraceTimelineEvent,
  WalrusProof,
} from "../components/types";
import type {
  EvidenceBundle,
  ReplayCaseDefinition,
  ReplayStep,
  RiskSnapshot,
  TraceCaseKind,
  TraceRiskLevel,
  WalrusProofReference,
} from "./tradetrace/types";

function outcomeFromKind(kind: TraceCaseKind): UiTraceCase["outcome"] {
  if (kind === "profit_trade") return "profit";
  if (kind === "loss_trade") return "loss";
  if (kind === "lp_risk_change") return "lp-risk";
  return "custom";
}

function timelineKindFromPhase(phase: ReplayStep["phase"]): TraceTimelineEvent["kind"] {
  switch (phase) {
    case "market_state":
      return "market";
    case "user_action":
      return "user-action";
    case "vault_risk":
      return "vault-risk";
    case "settlement":
      return "settlement";
  }
}

function riskLevelToUi(level: TraceRiskLevel): RiskSnapshotItem["level"] {
  return level;
}

function riskItemsFromSnapshot(snapshot: RiskSnapshot): RiskSnapshotItem[] {
  const items: RiskSnapshotItem[] = [
    {
      label: "Vault health factor",
      value:
        snapshot.healthFactorBps === undefined
          ? "n/a"
          : `${(snapshot.healthFactorBps / 100).toFixed(2)}%`,
      level: riskLevelToUi(snapshot.level),
      explanation: "Vault health factor captured at trace generation time.",
    },
    {
      label: "Vault utilization",
      value:
        snapshot.utilizationBps === undefined
          ? "n/a"
          : `${(snapshot.utilizationBps / 100).toFixed(2)}%`,
      level:
        snapshot.utilizationBps === undefined
          ? "medium"
          : snapshot.utilizationBps >= 8500
            ? "critical"
            : snapshot.utilizationBps >= 7000
              ? "high"
              : snapshot.utilizationBps >= 5000
                ? "medium"
                : "low",
      explanation: "Utilization indicates how much collateral is reserved by current positions.",
    },
  ];

  if (snapshot.leverageBps !== undefined) {
    items.push({
      label: "Position leverage",
      value: `${(snapshot.leverageBps / 10_000).toFixed(2)}x`,
      level:
        snapshot.leverageBps >= 20_000 ? "high" : snapshot.leverageBps >= 12_000 ? "medium" : "low",
      explanation: "Leverage is included for replay context only and is not a recommendation.",
    });
  }

  items.push(
    ...snapshot.notes.map((note, index) => ({
      label: `Risk note ${index + 1}`,
      value: "note",
      level: riskLevelToUi(snapshot.level),
      explanation: note,
    })),
  );

  return items;
}

function walrusToUi(walrus: WalrusProofReference): WalrusProof {
  return {
    status:
      walrus.status === "failed"
        ? "failed"
        : walrus.status === "pending"
          ? "publishing"
          : walrus.status === "published"
            ? "published"
            : "not-published",
    blobId: walrus.blobId,
    proofReference: walrus.proofId,
    errorMessage: walrus.error,
    publisher: walrus.adapter,
    publishedAt: walrus.storedAt,
  };
}

export function replayCaseToUiCase(replayCase: ReplayCaseDefinition): UiTraceCase {
  return {
    id: replayCase.id,
    title: replayCase.title,
    description: replayCase.summary,
    outcome: outcomeFromKind(replayCase.kind),
    managerId: replayCase.refs.managerId,
    oracleId: replayCase.refs.oracleId,
    tradeDigest: replayCase.replay.find((step) => step.digest)?.digest,
    generatedAt: replayCase.walrus.storedAt,
  };
}

export function evidenceBundleToUiBundle(bundle: EvidenceBundle): UiEvidenceBundle {
  return {
    traceId: bundle.id,
    generatedAt: bundle.generatedAt,
    dataSources: bundle.dataSources.map(
      (source) => `${source.resource}: ${source.url} (${source.status}, ${source.fetchedAt})`,
    ),
    managerId: bundle.objectRefs.managerId,
    oracleId: bundle.objectRefs.oracleId,
    tradeDigest: bundle.txDigests[0],
    riskSnapshot: riskItemsFromSnapshot(bundle.riskSnapshot),
    timeline: bundle.replay.map(
      (step, index): TraceTimelineEvent => ({
        id: step.id,
        step: index + 1,
        kind: timelineKindFromPhase(step.phase),
        title: step.title,
        timestamp: step.timestamp,
        summary: step.explanation,
        actor: step.phase === "user_action" ? "user / keeper" : "DeepBook Predict",
        objectIds: [
          bundle.objectRefs.managerId,
          bundle.objectRefs.oracleId,
          bundle.objectRefs.vaultId,
        ].filter((objectId): objectId is string => Boolean(objectId)),
        txDigest: step.digest,
        metrics: Object.entries(step.metrics).map(([label, value]) => ({
          label,
          value: typeof value === "boolean" ? String(value) : (value ?? "n/a"),
          tone: step.riskLevel,
        })),
      }),
    ),
    walrus: walrusToUi(bundle.walrus),
    raw: bundle,
  };
}

export function evidenceBundleToUiCase(bundle: EvidenceBundle): UiTraceCase {
  return {
    id: bundle.id,
    title: bundle.title,
    description: `${bundle.objectRefs.marketId} · ${bundle.dataSources.length} data sources`,
    outcome: outcomeFromKind(bundle.caseKind),
    managerId: bundle.objectRefs.managerId,
    oracleId: bundle.objectRefs.oracleId,
    tradeDigest: bundle.txDigests[0],
    generatedAt: bundle.generatedAt,
  };
}
