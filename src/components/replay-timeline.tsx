import { useTranslation } from "react-i18next";
import type { TraceTimelineEvent } from "./types";
import { Badge } from "./ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";

const kindLabelKey: Record<TraceTimelineEvent["kind"], string> = {
  market: "timeline.kind.market",
  "user-action": "timeline.kind.user_action",
  "vault-risk": "timeline.kind.vault_risk",
  settlement: "timeline.kind.settlement",
  walrus: "timeline.kind.walrus",
};

export interface ReplayTimelineProps {
  events: TraceTimelineEvent[];
  activeEventId?: string;
  onSelectEvent?: (event: TraceTimelineEvent) => void;
}

export function ReplayTimeline({ events, activeEventId, onSelectEvent }: ReplayTimelineProps) {
  const { t } = useTranslation();

  return (
    <Card className="tt-timeline-card">
      <CardHeader>
        <CardTitle>{t("timeline.replay.title")}</CardTitle>
        <CardDescription>{t("timeline.replay.desc")}</CardDescription>
      </CardHeader>
      <CardContent>
        {events.length === 0 ? (
          <div className="tt-empty-state">
            <span className="tt-empty-state__icon">∅</span>
            {t("timeline.replay.empty")}
          </div>
        ) : (
          <ol className="tt-timeline">
            {events.map((event) => {
              const active = event.id === activeEventId;
              return (
                <li
                  key={event.id}
                  className={`tt-timeline__item ${active ? "tt-timeline__item--active" : ""}`.trim()}
                >
                  <button
                    type="button"
                    onClick={() => onSelectEvent?.(event)}
                    className="tt-timeline__button"
                  >
                    <span className="tt-timeline__rail">
                      <span>{event.step}</span>
                    </span>
                    <span className="tt-timeline__body">
                      <span className="tt-timeline__meta">
                        <Badge>{t(kindLabelKey[event.kind])}</Badge>
                        <time dateTime={event.timestamp}>
                          {new Date(event.timestamp).toLocaleString()}
                        </time>
                      </span>
                      <strong>{event.title}</strong>
                      <span>{event.summary}</span>
                      {event.metrics?.length ? (
                        <span className="tt-metric-row">
                          {event.metrics.map((metric) => (
                            <span className="tt-metric-chip" key={`${event.id}-${metric.label}`}>
                              <span>{metric.label}</span>
                              <strong>{metric.value}</strong>
                            </span>
                          ))}
                        </span>
                      ) : null}
                      {event.objectIds?.length || event.txDigest ? (
                        <span className="tt-object-row">
                          {event.objectIds?.map((objectId) => (
                            <code key={objectId}>{objectId}</code>
                          ))}
                          {event.txDigest ? <code>tx {event.txDigest}</code> : null}
                        </span>
                      ) : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}
