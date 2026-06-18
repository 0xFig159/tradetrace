export type TraceRiskLevel = "low" | "medium" | "high" | "critical";

export type TraceStepKind = "market" | "user-action" | "vault-risk" | "settlement" | "walrus";

export interface TraceCase {
  id: string;
  title: string;
  description: string;
  outcome: "profit" | "loss" | "lp-risk" | "custom";
  managerId?: string;
  oracleId?: string;
  tradeDigest?: string;
  generatedAt?: string;
}

export interface TraceTimelineEvent {
  id: string;
  step: number;
  kind: TraceStepKind;
  title: string;
  timestamp: string;
  summary: string;
  actor?: string;
  objectIds?: string[];
  txDigest?: string;
  metrics?: Array<{
    label: string;
    value: string | number;
    tone?: TraceRiskLevel;
  }>;
}

export interface RiskSnapshotItem {
  label: string;
  value: string | number;
  previousValue?: string | number;
  level: TraceRiskLevel;
  explanation: string;
}

export interface WalrusProof {
  status: "not-published" | "publishing" | "published" | "failed";
  blobId?: string;
  proofReference?: string;
  publisher?: string;
  publishedAt?: string;
  errorMessage?: string;
}

export interface EvidenceBundle {
  traceId: string;
  generatedAt: string;
  dataSources: string[];
  managerId?: string;
  oracleId?: string;
  tradeDigest?: string;
  riskSnapshot: RiskSnapshotItem[];
  timeline: TraceTimelineEvent[];
  walrus?: WalrusProof;
  raw?: unknown;
}
