import { useTranslation } from "react-i18next";
import type { RiskSnapshotItem } from "./types";
import { Badge } from "./ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";

const riskLabelKey: Record<string, string> = {
  low: "risk.low",
  medium: "risk.medium",
  high: "risk.high",
  critical: "risk.critical",
};

export interface RiskSnapshotProps {
  items: RiskSnapshotItem[];
}

export function RiskSnapshot({ items }: RiskSnapshotProps) {
  const { t } = useTranslation();

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("risk.title")}</CardTitle>
        <CardDescription>{t("risk.desc")}</CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <div className="tt-empty-state">
            <span className="tt-empty-state__icon">∅</span>
            {t("risk.empty")}
          </div>
        ) : (
          <dl className="tt-risk-grid">
            {items.map((item) => (
              <div className="tt-risk-item" key={item.label}>
                <dt>
                  <span>{item.label}</span>
                  <Badge tone={item.level as any}>{t(riskLabelKey[item.level])}</Badge>
                </dt>
                <dd>
                  <strong>{item.value}</strong>
                  {item.previousValue !== undefined ? (
                    <span>
                      {t("risk.previous")} {item.previousValue}
                    </span>
                  ) : null}
                  <p>{item.explanation}</p>
                </dd>
              </div>
            ))}
          </dl>
        )}
      </CardContent>
    </Card>
  );
}
