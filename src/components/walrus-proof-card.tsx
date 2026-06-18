import { useTranslation } from "react-i18next";
import type { WalrusProof } from "./types";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";

const toneMap: Record<WalrusProof["status"], "neutral" | "medium" | "success" | "critical"> = {
  "not-published": "neutral",
  publishing: "medium",
  published: "success",
  failed: "critical",
};

const labelKey: Record<WalrusProof["status"], string> = {
  "not-published": "walrus_proof.not_published",
  publishing: "walrus_proof.publishing",
  published: "walrus_proof.published",
  failed: "walrus_proof.failed",
};

function safeLocaleTime(value: string | undefined): string {
  if (!value) return "—";
  try {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString();
  } catch {
    return "—";
  }
}

export interface WalrusProofCardProps {
  proof: WalrusProof;
  onPublishTrace?: () => void;
  onOpenProof?: (proof: WalrusProof) => void;
}

export function WalrusProofCard({ proof, onPublishTrace, onOpenProof }: WalrusProofCardProps) {
  const { t } = useTranslation();
  const canOpen = proof.status === "published" && Boolean(proof.proofReference || proof.blobId);

  return (
    <Card className="tt-walrus-card">
      <CardHeader>
        <CardTitle>{t("walrus_proof.title")}</CardTitle>
        <CardDescription>{t("walrus_proof.desc")}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="tt-walrus-status tt-walrus-status--idle">
          <Badge tone={toneMap[proof.status]}>{t(labelKey[proof.status])}</Badge>
          {proof.publishedAt ? (
            <time
              dateTime={proof.publishedAt}
              style={{
                fontFamily: "var(--tt-font-mono)",
                fontSize: 12,
                color: "var(--tt-text-tertiary)",
              }}
            >
              {safeLocaleTime(proof.publishedAt)}
            </time>
          ) : null}
        </div>
        <dl className="tt-proof-list">
          <div>
            <dt>{t("walrus_proof.blob_id")}</dt>
            <dd>{proof.blobId ? <code>{proof.blobId}</code> : "—"}</dd>
          </div>
          <div>
            <dt>{t("walrus_proof.proof_ref")}</dt>
            <dd>{proof.proofReference ? <code>{proof.proofReference}</code> : "—"}</dd>
          </div>
          <div>
            <dt>{t("walrus_proof.publisher")}</dt>
            <dd>{proof.publisher ? <code>{proof.publisher}</code> : "—"}</dd>
          </div>
        </dl>
        {proof.errorMessage ? <p className="tt-proof-error">{proof.errorMessage}</p> : null}
        <div className="tt-proof-actions">
          <Button
            type="button"
            variant="primary"
            onClick={onPublishTrace}
            disabled={proof.status === "publishing"}
          >
            {t("walrus_proof.publish_btn")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenProof?.(proof)}
            disabled={!canOpen}
          >
            {t("walrus_proof.open_btn")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
