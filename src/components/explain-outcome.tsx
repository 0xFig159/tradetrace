import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { OutcomeExplanationBundle } from "../lib/tradetrace/types";
import { RawJsonPanel } from "./raw-json-panel";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";

interface AiInterpretation {
  interpretation: string;
}

interface ExplainOutcomeProps {
  bundle?: OutcomeExplanationBundle;
  onAttachProof?: () => void;
  onCopyJson?: (json: string) => void;
  onPublishWalrus?: () => void;
  publishing?: boolean;
}

function display(value: string | undefined, fallback: string) {
  return value?.trim() ? value : fallback;
}

function shortHash(hash?: string) {
  return hash ? `${hash.slice(0, 14)}…${hash.slice(-10)}` : "—";
}

function safeLocaleTime(value: string | undefined): string {
  if (!value) return "—";
  try {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString();
  } catch {
    return "—";
  }
}

function formatPrice(value: string | undefined, unit?: string): string {
  if (!value) return "—";
  const num = Number(value);
  if (Number.isNaN(num)) return value;
  // On-chain prices are in MIST (1e9), convert to human-readable
  // ponytail: assumes 9 decimal places for price values
  const converted = num / 1e9;
  const formatted = converted.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });
  return unit ? `${formatted} ${unit}` : formatted;
}

function formatPayout(value: string | undefined): string {
  if (!value) return "—";
  // "0 DUSDC" → show as-is; raw number → format
  if (/[A-Za-z]/.test(value)) return value;
  const num = Number(value);
  if (Number.isNaN(num)) return value;
  return num.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 6,
  });
}

function displayInterpretation(text: string) {
  // Simple markdown-like rendering: split on double-newline for paragraphs
  return text.split("\n\n").map((paragraph, i) => {
    if (paragraph.startsWith("## ")) {
      return (
        <h3 key={i} className="tt-ai-interp__heading">
          {paragraph.replace("## ", "")}
        </h3>
      );
    }
    return (
      <p key={i} className="tt-ai-interp__paragraph">
        {paragraph.split("\n").map((line, j) => (
          <span key={j}>
            {line}
            {j < paragraph.split("\n").length - 1 ? <br /> : null}
          </span>
        ))}
      </p>
    );
  });
}

export function ExplainOutcome({
  bundle,
  onAttachProof,
  onCopyJson,
  onPublishWalrus,
  publishing,
}: ExplainOutcomeProps) {
  const { t, i18n } = useTranslation();
  const [aiText, setAiText] = useState<string | undefined>();
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | undefined>();

  async function handleAiExplain() {
    if (!bundle) return;
    setAiLoading(true);
    setAiError(undefined);
    setAiText(undefined);
    try {
      const response = await fetch("/api/ai-explain", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          bundle,
          locale: i18n.resolvedLanguage ?? "en",
        }),
      });
      const json = (await response.json()) as AiInterpretation & { error?: string };
      if (!response.ok) throw new Error(json.error ?? "AI explanation failed");
      setAiText(json.interpretation);
    } catch (caught) {
      setAiError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setAiLoading(false);
    }
  }
  if (!bundle) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("explain.empty.title")}</CardTitle>
          <CardDescription>{t("explain.empty.desc")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="tt-empty-state">
            <span className="tt-empty-state__icon">⌘</span>
            {t("explain.empty.label")} <strong>{t("explain.empty.action")}</strong>.
          </div>
        </CardContent>
      </Card>
    );
  }

  const verified = Boolean(bundle.walrus.verifiedAt);

  return (
    <section className="tt-fade-in">
      <div className="tt-outcome-hero">
        <div className="tt-outcome-hero__info">
          <span className="tt-outcome-hero__eyebrow">{t("outcome.hero.eyebrow")}</span>
          <h1 className="tt-outcome-hero__title">
            {bundle.outcome.status === "WIN"
              ? t("outcome.hero.won")
              : bundle.outcome.status === "LOSS"
                ? t("outcome.hero.lost")
                : t("outcome.hero.outcome")}
          </h1>
          <p className="tt-outcome-hero__summary">{bundle.explanation.summary}</p>
        </div>
        <div className="tt-outcome-hero__status-block">
          <Badge
            tone={
              bundle.outcome.status === "WIN"
                ? "success"
                : bundle.outcome.status === "LOSS"
                  ? "critical"
                  : bundle.outcome.status === "PARTIAL"
                    ? "medium"
                    : "neutral"
            }
          >
            {bundle.outcome.status}
          </Badge>
          <span className="tt-outcome-hero__id">{bundle.id}</span>
        </div>
      </div>

      <div className="tt-explain-layout">
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--tt-gap)" }}>
          <Card>
            <CardHeader>
              <CardTitle>{t("outcome.status.title")}</CardTitle>
              <CardDescription>{bundle.explanation.summary}</CardDescription>
            </CardHeader>
            <CardContent>
              <div
                className={`tt-outcome-status tt-outcome-status--${bundle.outcome.status.toLowerCase()}`}
              >
                <Badge
                  tone={
                    bundle.outcome.status === "WIN"
                      ? "success"
                      : bundle.outcome.status === "LOSS"
                        ? "critical"
                        : bundle.outcome.status === "PARTIAL"
                          ? "medium"
                          : "neutral"
                  }
                >
                  {bundle.outcome.status}
                </Badge>
                <span className="tt-outcome-status__pnl">
                  {bundle.outcome.pnl
                    ? `${formatPayout(bundle.outcome.pnl)}${!/[A-Za-z]/.test(bundle.outcome.pnl) && bundle.outcome.quoteAsset ? ` ${bundle.outcome.quoteAsset}` : ""}`
                    : bundle.outcome.status === "LOSS"
                      ? t("outcome.pnl.not_verified")
                      : t("outcome.pnl.missing")}
                </span>
                <span className="tt-outcome-status__payout">
                  {t("outcome.payout.label")} {formatPayout(bundle.outcome.payout)}
                </span>
              </div>

              <dl className="tt-outcome-grid">
                <div>
                  <dt>{t("outcome.position_type")}</dt>
                  <dd>{bundle.instrument.type}</dd>
                </div>
                <div>
                  <dt>{t("outcome.direction")}</dt>
                  <dd>{display(bundle.instrument.direction, t("common.unknown"))}</dd>
                </div>
                <div>
                  <dt>{t("outcome.strike")}</dt>
                  <dd>{formatPrice(bundle.instrument.strike, bundle.outcome.quoteAsset)}</dd>
                </div>
                <div>
                  <dt>{t("outcome.settlement")}</dt>
                  <dd>
                    {formatPrice(bundle.settlement.settlementPrice, bundle.outcome.quoteAsset)}
                  </dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("why.title")}</CardTitle>
              <CardDescription>{t("why.desc")}</CardDescription>
            </CardHeader>
            <CardContent>
              <ol className="tt-reason-list">
                {bundle.explanation.reasons.map((reason) => (
                  <li key={reason.id}>
                    <strong>{reason.text}</strong>
                    <span>
                      {t("why.evidence")}{" "}
                      {reason.evidenceRefs.map((ref) => (
                        <code key={ref}>{ref}</code>
                      ))}
                    </span>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("timeline.title")}</CardTitle>
              <CardDescription>{t("timeline.desc")}</CardDescription>
            </CardHeader>
            <CardContent>
              {bundle.evidence.events.length === 0 ? (
                <div className="tt-empty-state">
                  <span className="tt-empty-state__icon">∅</span>
                  {t("timeline.empty")}
                </div>
              ) : (
                <ol className="tt-evidence-timeline">
                  {bundle.evidence.events.map((event, index) => (
                    <li key={`${event.type}-${index}`}>
                      <span>{index + 1}</span>
                      <div>
                        <strong>{event.type}</strong>
                        {event.timestamp ? <small>{safeLocaleTime(event.timestamp)}</small> : null}
                        {event.digest ? <code>{event.digest}</code> : null}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("ai_explain.title")}</CardTitle>
              <CardDescription>{t("ai_explain.desc")}</CardDescription>
            </CardHeader>
            <CardContent>
              {aiText ? (
                <div className="tt-ai-interp">{displayInterpretation(aiText)}</div>
              ) : aiError ? (
                <div className="tt-error">
                  <span className="tt-error__icon">!</span>
                  {t("ai_explain.error", { error: aiError })}
                </div>
              ) : null}
              {!aiText && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleAiExplain}
                  disabled={aiLoading}
                >
                  {aiLoading ? t("ai_explain.explaining") : t("ai_explain.button")}
                </Button>
              )}
            </CardContent>
          </Card>
        </div>

        <aside style={{ display: "flex", flexDirection: "column", gap: "var(--tt-gap)" }}>
          <Card className="tt-walrus-card">
            <CardHeader>
              <CardTitle>{t("walrus.title")}</CardTitle>
              <CardDescription>{t("walrus.desc")}</CardDescription>
            </CardHeader>
            <CardContent>
              <div
                className={`tt-walrus-status ${
                  verified
                    ? "tt-walrus-status--verified"
                    : bundle.walrus.status === "failed"
                      ? "tt-walrus-status--failed"
                      : bundle.walrus.status !== "not_configured"
                        ? "tt-walrus-status--pending"
                        : "tt-walrus-status--idle"
                }`}
              >
                <Badge
                  tone={
                    verified
                      ? "success"
                      : bundle.walrus.status === "failed"
                        ? "critical"
                        : "neutral"
                  }
                >
                  {verified
                    ? t("walrus.verified")
                    : bundle.walrus.status === "not_configured"
                      ? t("walrus.idle")
                      : bundle.walrus.status}
                </Badge>
                <span className="tt-walrus-status__label">
                  {verified
                    ? t("walrus.hash_matches")
                    : bundle.walrus.status === "failed"
                      ? t("walrus.verify_failed")
                      : t("walrus.awaiting")}
                </span>
              </div>

              <dl className="tt-proof-list">
                <div>
                  <dt>{t("walrus.evidence_hash")}</dt>
                  <dd title={bundle.integrity.canonicalJsonHash}>
                    {shortHash(bundle.integrity.canonicalJsonHash)}
                  </dd>
                </div>
                <div>
                  <dt>{t("walrus.blob_id")}</dt>
                  <dd>{bundle.walrus.blobId ? <code>{bundle.walrus.blobId}</code> : "—"}</dd>
                </div>
                <div>
                  <dt>{t("walrus.blob_url")}</dt>
                  <dd>{bundle.walrus.blobUrl ? <code>{bundle.walrus.blobUrl}</code> : "—"}</dd>
                </div>
                <div>
                  <dt>{t("walrus.verified_at")}</dt>
                  <dd>{safeLocaleTime(bundle.walrus.verifiedAt)}</dd>
                </div>
              </dl>

              {bundle.walrus.error && bundle.walrus.status !== "not_configured" ? (
                <p className="tt-proof-error">{bundle.walrus.error}</p>
              ) : null}

              <div className="tt-proof-actions">
                {!verified && onPublishWalrus ? (
                  <Button
                    type="button"
                    variant="primary"
                    onClick={onPublishWalrus}
                    disabled={publishing}
                  >
                    {publishing ? t("walrus.publishing") : t("walrus.publish_btn")}
                  </Button>
                ) : null}
                <Button type="button" variant="ghost" onClick={onAttachProof}>
                  {t("walrus.verify_btn")}
                </Button>
              </div>
            </CardContent>
          </Card>

          <RawJsonPanel
            value={bundle}
            title={t("json.title")}
            downloadFilename={`${bundle.id}.json`}
            onCopy={onCopyJson}
          />
        </aside>
      </div>
    </section>
  );
}
