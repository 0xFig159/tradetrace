import { useTranslation } from "react-i18next";
import type { TraceCase } from "./types";
import { Badge } from "./ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";

const outcomeLabelKey: Record<TraceCase["outcome"], string> = {
  profit: "cases.profit",
  loss: "cases.loss",
  "lp-risk": "cases.lp_risk",
  custom: "cases.custom",
};

const outcomeTone: Record<TraceCase["outcome"], "success" | "critical" | "neutral" | "medium"> = {
  profit: "success",
  loss: "critical",
  "lp-risk": "medium",
  custom: "neutral",
};

export interface CaseSelectorProps {
  cases: TraceCase[];
  selectedCaseId?: string;
  onSelectCase?: (traceCase: TraceCase) => void;
}

export function CaseSelector({ cases, selectedCaseId, onSelectCase }: CaseSelectorProps) {
  const { t } = useTranslation();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("cases.title")}</CardTitle>
        <CardDescription>{t("cases.desc")}</CardDescription>
      </CardHeader>
      <CardContent>
        {cases.length === 0 ? (
          <div className="tt-empty-state">
            <span className="tt-empty-state__icon">∅</span>
            {t("cases.empty")}
          </div>
        ) : (
          <div className="tt-case-grid" role="listbox" aria-label="TradeTrace replay cases">
            {cases.map((traceCase) => {
              const selected = traceCase.id === selectedCaseId;
              return (
                <button
                  type="button"
                  key={traceCase.id}
                  className={`tt-case-card ${selected ? "tt-case-card--selected" : ""}`.trim()}
                  onClick={() => onSelectCase?.(traceCase)}
                  aria-pressed={selected}
                >
                  <span className="tt-case-card__topline">
                    <Badge tone={outcomeTone[traceCase.outcome]}>
                      {t(outcomeLabelKey[traceCase.outcome])}
                    </Badge>
                    {traceCase.generatedAt ? (
                      <span
                        style={{
                          fontFamily: "var(--tt-font-mono)",
                          fontSize: 11,
                          color: "var(--tt-text-tertiary)",
                        }}
                      >
                        {new Date(traceCase.generatedAt).toLocaleString()}
                      </span>
                    ) : null}
                  </span>
                  <strong>{traceCase.title}</strong>
                  <span>{traceCase.description}</span>
                  <span className="tt-object-row">
                    {traceCase.managerId ? <code>manager {traceCase.managerId}</code> : null}
                    {traceCase.oracleId ? <code>oracle {traceCase.oracleId}</code> : null}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
