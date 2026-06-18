import { createFileRoute } from "@tanstack/react-router";
import { type ChangeEvent, type FormEvent, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ExplainOutcome,
} from "../components";
import { LanguageSwitcher } from "../components/language-switcher";
import { HowItWorks } from "../components/how-it-works";
import { WALRUS_TESTNET_AGGREGATOR_URL, buildWalrusBlobUrl } from "../lib/tradetrace/walrusUrl";
import type {
  Direction,
  OutcomeExplanationBundle,
  WalrusProofReference,
} from "../lib/tradetrace/types";

export const Route = createFileRoute("/")({ component: Home });

const STORAGE_KEY = "tradetrace.outcome-explanations.v1";
const DEFAULT_PREDICT_SERVER = "https://predict-server.testnet.mystenlabs.com";
const EXAMPLE_TX_DIGEST = "DpM4Bnk5sZv5jLonAbwqnoYazhkKqi7GbQyLS46jE4Gt";

interface ExplainRequestForm {
  baseUrl: string;
  txDigest: string;
  managerId: string;
  oracleId: string;
  expiry: string;
  strike: string;
  direction: Direction;
  redeemDigest: string;
  predictId: string;
}

interface ProofForm {
  blobId: string;
  aggregatorUrl: string;
  proofReference: string;
}

function queryString(form: ExplainRequestForm) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(form)) {
    if (typeof value === "string" && value.trim()) params.set(key, value.trim());
  }
  return params.toString();
}

function isOutcomeExplanationBundle(value: unknown): value is OutcomeExplanationBundle {
  return (
    Boolean(value) &&
    typeof value === "object" &&
    (value as OutcomeExplanationBundle).schema === "tradetrace.outcome-explanation.v1" &&
    typeof (value as OutcomeExplanationBundle).id === "string" &&
    Boolean((value as OutcomeExplanationBundle).explanation)
  );
}

function loadStoredBundles() {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]") as unknown;
    return Array.isArray(parsed) ? parsed.filter(isOutcomeExplanationBundle) : [];
  } catch {
    return [];
  }
}

function upsertBundle(bundles: OutcomeExplanationBundle[], next: OutcomeExplanationBundle) {
  const withoutCurrent = bundles.filter((bundle) => bundle.id !== next.id);
  return [next, ...withoutCurrent].slice(0, 5);
}

function Home() {
  const { t } = useTranslation();
  const [form, setForm] = useState<ExplainRequestForm>({
    baseUrl: DEFAULT_PREDICT_SERVER,
    txDigest: "",
    managerId: "",
    oracleId: "",
    expiry: "",
    strike: "",
    direction: "UP",
    redeemDigest: "",
    predictId: "",
  });
  const [proofForm, setProofForm] = useState<ProofForm>({
    blobId: "",
    aggregatorUrl: WALRUS_TESTNET_AGGREGATOR_URL,
    proofReference: "",
  });
  const [bundles, setBundles] = useState<OutcomeExplanationBundle[]>(() => loadStoredBundles());
  const [selectedId, setSelectedId] = useState<string | undefined>(
    () => loadStoredBundles()[0]?.id,
  );
  const [showProofForm, setShowProofForm] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | undefined>();
  const [publishing, setPublishing] = useState(false);

  const bundle = bundles.find((item) => item.id === selectedId) ?? bundles[0];

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(bundles));
  }, [bundles]);

  useEffect(() => {
    if (
      !bundle ||
      bundle.walrus.verifiedAt ||
      bundle.walrus.status === "failed" ||
      verifyingId === bundle.id
    )
      return;
    if (bundle.walrus.blobUrl || bundle.walrus.blobId) {
      void verifyBundleWithWalrus({ target: bundle, silent: true });
    }
  }, [bundle, verifyingId]);

  function updateField(field: keyof ExplainRequestForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function updateProofField(field: keyof ProofForm, value: string | boolean) {
    setProofForm((current) => ({ ...current, [field]: value }));
  }

  function saveBundle(next: OutcomeExplanationBundle) {
    setBundles((current) => upsertBundle(current, next));
    setSelectedId(next.id);
  }

  async function explainOutcome(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(undefined);
    try {
      const response = await fetch(`/api/traces?${queryString(form)}`);
      const json = (await response.json()) as OutcomeExplanationBundle | { error?: string };
      if (!response.ok) {
        throw new Error("error" in json && json.error ? json.error : "Outcome explanation failed");
      }
      if (!isOutcomeExplanationBundle(json))
        throw new Error("API did not return an outcome explanation bundle");
      saveBundle(json);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setLoading(false);
    }
  }

  async function importEvidence(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(undefined);
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      if (!isOutcomeExplanationBundle(parsed)) {
        throw new Error("Selected file is not a TradeTrace outcome explanation bundle");
      }
      saveBundle(parsed);
      event.target.value = "";
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    }
  }

  async function verifyBundleWithWalrus(input: {
    target: OutcomeExplanationBundle;
    blobId?: string;
    aggregatorUrl?: string;
    proofReference?: string;
    silent?: boolean;
  }) {
    if (!input.target.walrus.blobUrl && !input.target.walrus.blobId && !input.blobId) return;
    setVerifyingId(input.target.id);
    if (!input.silent) setError(undefined);
    try {
      const response = await fetch("/api/verify-walrus", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          bundle: input.target,
          blobId: input.blobId?.trim() || input.target.walrus.blobId,
          aggregatorUrl: input.aggregatorUrl?.trim() || undefined,
          proofReference: input.proofReference?.trim() || input.target.walrus.proofId,
        }),
      });
      const json = (await response.json()) as { walrus?: WalrusProofReference; error?: string };
      if (!response.ok || !json.walrus) throw new Error(json.error ?? "Walrus verification failed");
      saveBundle({ ...input.target, walrus: json.walrus });
    } catch (caught) {
      if (!input.silent) setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setVerifyingId(undefined);
    }
  }

  async function attachProof(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!bundle) return;
    if (!proofForm.blobId.trim() && !bundle.walrus.blobId) {
      setError(t("verify.paste_error"));
      return;
    }
    setLoading(true);
    await verifyBundleWithWalrus({
      target: bundle,
      blobId: proofForm.blobId,
      aggregatorUrl: proofForm.aggregatorUrl,
      proofReference: proofForm.proofReference,
    });
    setLoading(false);
    setShowProofForm(false);
    setProofForm({ blobId: "", aggregatorUrl: WALRUS_TESTNET_AGGREGATOR_URL, proofReference: "" });
  }

  async function publishBundle() {
    if (!bundle) return;
    setPublishing(true);
    setError(undefined);
    try {
      const response = await fetch("/api/publish-walrus", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ bundle }),
      });
      const json = (await response.json()) as {
        blobId?: string;
        objectId?: string;
        proofId?: string;
        error?: string;
      };
      if (!response.ok || !json.blobId) throw new Error(json.error ?? "Walrus publish failed");

      const updatedBundle: OutcomeExplanationBundle = {
        ...bundle,
        walrus: {
          ...bundle.walrus,
          blobId: json.blobId,
          objectId: json.objectId,
          proofId: json.proofId,
          blobUrl: buildWalrusBlobUrl({
            blobId: json.blobId,
            aggregatorUrl: WALRUS_TESTNET_AGGREGATOR_URL,
          }),
          storedAt: new Date().toISOString(),
        },
      };
      saveBundle(updatedBundle);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setPublishing(false);
    }
  }

  async function copyJson(json: string) {
    await navigator.clipboard.writeText(json);
  }

  return (
    <>
      <header className="tt-shell tt-shell--page" style={{ paddingBottom: 0 }}>
        <div className="tt-topbar">
          <a href="/" className="tt-topbar__brand">
            <span className="tt-topbar__brand-mark">{t("brand.mark")}</span>
            {t("brand.name")}
            <span className="tt-topbar__tagline">{t("brand.tagline")}</span>
          </a>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div className="tt-topbar__status">
              <span className="tt-topbar__dot" />
              {t("brand.status")}
            </div>
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      <main className="tt-shell tt-shell--page">
        <HowItWorks />

        <div className="tt-split">
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--tt-gap)" }}>
            <Card>
              <CardHeader>
                <CardTitle>{t("explain.title")}</CardTitle>
                <CardDescription>{t("explain.desc")}</CardDescription>
              </CardHeader>
              <CardContent>
                <form className="tt-explain-form" onSubmit={explainOutcome}>
                  <div className="tt-explain-form__input-group">
                    <label className="tt-explain-form__label">{t("explain.digest.label")}</label>
                    <input
                      className="tt-explain-form__input"
                      value={form.txDigest}
                      onChange={(event) => updateField("txDigest", event.target.value)}
                      placeholder={t("explain.digest.placeholder")}
                      required={!form.managerId || !form.oracleId}
                    />
                  </div>

                  <div className="tt-explain-form__actions">
                    <Button type="submit" variant="primary" disabled={loading}>
                      {loading ? t("explain.submitting") : t("explain.submit")}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => updateField("txDigest", EXAMPLE_TX_DIGEST)}
                    >
                      {t("explain.fill.example")}
                    </Button>
                  </div>

                  <details className="tt-advanced">
                    <summary className="tt-advanced__summary">{t("explain.advanced")}</summary>
                    <div className="tt-advanced__body">
                      <label className="tt-explain-form__input-group tt-advanced__full">
                        <span className="tt-explain-form__label">{t("explain.server.label")}</span>
                        <input
                          className="tt-explain-form__input"
                          value={form.baseUrl}
                          onChange={(event) => updateField("baseUrl", event.target.value)}
                          placeholder={t("explain.server.placeholder")}
                          required
                        />
                      </label>
                      <label className="tt-explain-form__input-group">
                        <span className="tt-explain-form__label">{t("explain.manager.label")}</span>
                        <input
                          className="tt-explain-form__input"
                          value={form.managerId}
                          onChange={(event) => updateField("managerId", event.target.value)}
                        />
                      </label>
                      <label className="tt-explain-form__input-group">
                        <span className="tt-explain-form__label">{t("explain.oracle.label")}</span>
                        <input
                          className="tt-explain-form__input"
                          value={form.oracleId}
                          onChange={(event) => updateField("oracleId", event.target.value)}
                        />
                      </label>
                      <label className="tt-explain-form__input-group">
                        <span className="tt-explain-form__label">{t("explain.expiry.label")}</span>
                        <input
                          className="tt-explain-form__input"
                          value={form.expiry}
                          onChange={(event) => updateField("expiry", event.target.value)}
                        />
                      </label>
                      <label className="tt-explain-form__input-group">
                        <span className="tt-explain-form__label">{t("explain.strike.label")}</span>
                        <input
                          className="tt-explain-form__input"
                          value={form.strike}
                          onChange={(event) => updateField("strike", event.target.value)}
                        />
                      </label>
                      <label className="tt-explain-form__input-group">
                        <span className="tt-explain-form__label">
                          {t("explain.direction.label")}
                        </span>
                        <select
                          className="tt-explain-form__input"
                          value={form.direction}
                          onChange={(event) => updateField("direction", event.target.value)}
                        >
                          <option value="UP">{t("explain.direction.up")}</option>
                          <option value="DOWN">{t("explain.direction.down")}</option>
                        </select>
                      </label>
                      <label className="tt-explain-form__input-group">
                        <span className="tt-explain-form__label">{t("explain.redeem.label")}</span>
                        <input
                          className="tt-explain-form__input"
                          value={form.redeemDigest}
                          onChange={(event) => updateField("redeemDigest", event.target.value)}
                        />
                      </label>
                      <label className="tt-explain-form__input-group">
                        <span className="tt-explain-form__label">{t("explain.predict.label")}</span>
                        <input
                          className="tt-explain-form__input"
                          value={form.predictId}
                          onChange={(event) => updateField("predictId", event.target.value)}
                        />
                      </label>
                      <label className="tt-advanced__file-trigger">
                        <input type="file" accept="application/json" onChange={importEvidence} />
                        {t("explain.file.label")}
                      </label>
                    </div>
                  </details>
                </form>
                {error ? (
                  <div className="tt-error">
                    <span className="tt-error__icon">!</span>
                    {error}
                  </div>
                ) : null}
              </CardContent>
            </Card>

            <ExplainOutcome
              bundle={bundle}
              onAttachProof={bundle ? () => setShowProofForm(true) : undefined}
              onCopyJson={copyJson}
              onPublishWalrus={bundle && !bundle.walrus.verifiedAt ? publishBundle : undefined}
              publishing={publishing}
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "var(--tt-gap)" }}>
            <Card>
              <CardHeader>
                <CardTitle>{t("recent.title")}</CardTitle>
                <CardDescription>{t("recent.desc")}</CardDescription>
              </CardHeader>
              <CardContent>
                {bundles.length === 0 ? (
                  <div className="tt-empty-state">
                    <span className="tt-empty-state__icon">∅</span>
                    {t("recent.empty")}
                  </div>
                ) : (
                  <div className="tt-recent-list">
                    {bundles.map((item) => (
                      <button
                        className={`tt-recent-item ${item.id === bundle?.id ? "tt-recent-item--active" : ""}`.trim()}
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedId(item.id)}
                      >
                        <span className="tt-recent-item__top">
                          <Badge
                            tone={
                              item.outcome.status === "WIN"
                                ? "success"
                                : item.outcome.status === "LOSS"
                                  ? "critical"
                                  : "neutral"
                            }
                          >
                            {item.outcome.status}
                          </Badge>
                          {item.instrument.direction ?? t("common.unknown")}{" "}
                          {item.instrument.strike ?? ""}
                        </span>
                        <span className="tt-recent-item__id">{item.id}</span>
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {showProofForm ? (
              <Card>
                <CardHeader>
                  <CardTitle>{t("verify.title")}</CardTitle>
                  <CardDescription>{t("verify.desc")}</CardDescription>
                </CardHeader>
                <CardContent>
                  <form className="tt-explain-form" onSubmit={attachProof}>
                    <div className="tt-explain-form__input-group">
                      <label className="tt-explain-form__label">{t("verify.blob.label")}</label>
                      <input
                        className="tt-explain-form__input"
                        value={proofForm.blobId}
                        onChange={(event) => updateProofField("blobId", event.target.value)}
                        placeholder={bundle?.walrus.blobId ?? t("verify.blob.placeholder")}
                      />
                    </div>
                    <div className="tt-explain-form__input-group">
                      <label className="tt-explain-form__label">
                        {t("verify.aggregator.label")}
                      </label>
                      <input
                        className="tt-explain-form__input"
                        value={proofForm.aggregatorUrl}
                        onChange={(event) => updateProofField("aggregatorUrl", event.target.value)}
                      />
                    </div>
                    <div className="tt-explain-form__input-group">
                      <label className="tt-explain-form__label">
                        {t("verify.reference.label")}
                      </label>
                      <input
                        className="tt-explain-form__input"
                        value={proofForm.proofReference}
                        onChange={(event) => updateProofField("proofReference", event.target.value)}
                      />
                    </div>
                    <div className="tt-explain-form__actions">
                      <Button type="submit" variant="primary" disabled={loading}>
                        {loading ? t("verify.submitting") : t("verify.submit")}
                      </Button>
                      <Button type="button" variant="ghost" onClick={() => setShowProofForm(false)}>
                        {t("verify.cancel")}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            ) : null}
          </div>
        </div>
      </main>
    </>
  );
}
