import { useTranslation } from "react-i18next";
import { useEffect, useMemo, useState } from "react";
import { Badge } from "./ui/badge";
import { CaseSelector } from "./case-selector";
import { RawJsonPanel } from "./raw-json-panel";
import { ReplayTimeline } from "./replay-timeline";
import { RiskSnapshot } from "./risk-snapshot";
import type { EvidenceBundle, TraceCase, TraceTimelineEvent, WalrusProof } from "./types";
import { WalrusProofCard } from "./walrus-proof-card";

export interface TraceReplayProps {
  cases: TraceCase[];
  selectedCaseId?: string;
  evidenceBundle?: EvidenceBundle;
  walrusProof?: WalrusProof;
  onSelectCase?: (traceCase: TraceCase) => void;
  onSelectTimelineEvent?: (event: TraceTimelineEvent) => void;
  onPublishTrace?: () => void;
  onOpenProof?: (proof: WalrusProof) => void;
  onCopyJson?: (json: string) => void;
}

export function TraceReplay({
  cases,
  selectedCaseId,
  evidenceBundle,
  walrusProof,
  onSelectCase,
  onSelectTimelineEvent,
  onPublishTrace,
  onOpenProof,
  onCopyJson,
}: TraceReplayProps) {
  const { t } = useTranslation();
  const [activeEventId, setActiveEventId] = useState<string | undefined>(
    evidenceBundle?.timeline[0]?.id,
  );
  useEffect(() => {
    setActiveEventId(evidenceBundle?.timeline[0]?.id);
  }, [evidenceBundle?.traceId, evidenceBundle?.timeline]);

  const proof = walrusProof ?? evidenceBundle?.walrus ?? { status: "not-published" as const };
  const selectedCase = useMemo(
    () => cases.find((traceCase) => traceCase.id === selectedCaseId),
    [cases, selectedCaseId],
  );

  function handleSelectEvent(event: TraceTimelineEvent) {
    setActiveEventId(event.id);
    onSelectTimelineEvent?.(event);
  }

  return (
    <div className="tt-shell tt-shell--page">
      <div className="tt-replay-hero">
        <div className="tt-replay-hero__info">
          <span className="tt-replay-hero__eyebrow">{t("replay.eyebrow")}</span>
          <h1 className="tt-replay-hero__title">{t("replay.title")}</h1>
          <p className="tt-replay-hero__summary">{t("replay.desc")}</p>
        </div>
        <div>
          <Badge tone={selectedCase ? "success" : "neutral"}>
            {selectedCase?.title ?? t("replay.no_case")}
          </Badge>
        </div>
      </div>

      <CaseSelector cases={cases} selectedCaseId={selectedCaseId} onSelectCase={onSelectCase} />

      <div className="tt-replay-layout">
        <div className="tt-replay-layout__primary">
          <ReplayTimeline
            events={evidenceBundle?.timeline ?? []}
            activeEventId={activeEventId}
            onSelectEvent={handleSelectEvent}
          />
          <RawJsonPanel
            value={evidenceBundle ?? { status: t("common.waiting_bundle") }}
            onCopy={onCopyJson}
          />
        </div>
        <aside className="tt-replay-layout__aside">
          <RiskSnapshot items={evidenceBundle?.riskSnapshot ?? []} />
          <WalrusProofCard
            proof={proof}
            onPublishTrace={onPublishTrace}
            onOpenProof={onOpenProof}
          />
        </aside>
      </div>
    </div>
  );
}
