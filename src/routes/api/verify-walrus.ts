import { createFileRoute } from "@tanstack/react-router";
import {
  assertOutcomeExplanationBundle,
  verifyOutcomeExplanationBlob,
} from "../../lib/tradetrace/outcomeExplanation";
import type { OutcomeExplanationBundle, WalrusProofReference } from "../../lib/tradetrace/types";
import { buildWalrusBlobUrl, normalizeWalrusAggregatorUrl } from "../../lib/tradetrace/walrusUrl";

function jsonResponse(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body, null, 2), {
    ...init,
    headers: new Headers({
      "content-type": "application/json; charset=utf-8",
      ...Object.fromEntries(new Headers(init.headers)),
    }),
  });
}

interface VerifyWalrusRequest {
  bundle?: OutcomeExplanationBundle;
  blobUrl?: string;
  blobText?: string;
  blobId?: string;
  aggregatorUrl?: string;
  proofReference?: string;
}

function blobUrlFromRequest(input: VerifyWalrusRequest, bundle: OutcomeExplanationBundle) {
  if (input.blobUrl?.trim()) return input.blobUrl.trim();
  const blobId = input.blobId?.trim() || bundle.walrus.blobId?.trim();
  if (!blobId) return undefined;
  return buildWalrusBlobUrl({
    blobId,
    aggregatorUrl:
      input.aggregatorUrl ??
      bundle.walrus.blobUrl?.replace(/\/v1\/blobs\/.+$/, "") ??
      process.env.WALRUS_AGGREGATOR_URL,
  });
}

async function blobTextFromRequest(input: VerifyWalrusRequest, bundle: OutcomeExplanationBundle) {
  if (input.blobText?.trim()) return { blobText: input.blobText, blobUrl: input.blobUrl };
  const blobUrl = blobUrlFromRequest(input, bundle);
  if (!blobUrl) throw new Error("blobId, blobUrl, or blobText is required");
  const response = await fetch(blobUrl, { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`Walrus blob download failed: HTTP ${response.status}`);
  return { blobText: await response.text(), blobUrl };
}

async function handlePost(request: Request) {
  let body: VerifyWalrusRequest = {};
  try {
    body = (await request.json()) as VerifyWalrusRequest;
  } catch {
    return jsonResponse({ error: "Request body must be JSON" }, { status: 400 });
  }

  if (!body.bundle) return jsonResponse({ error: "bundle is required" }, { status: 400 });

  try {
    const bundle = assertOutcomeExplanationBundle(body.bundle);
    const { blobText, blobUrl } = await blobTextFromRequest(body, bundle);
    const verification = verifyOutcomeExplanationBlob({ bundle, blobText });
    const walrus: WalrusProofReference = {
      ...bundle.walrus,
      adapter: "walrus",
      status: verification.verified ? "published" : "failed",
      blobId: body.blobId?.trim() || bundle.walrus.blobId,
      proofId: body.proofReference?.trim() || bundle.walrus.proofId,
      objectId: body.proofReference?.trim() || bundle.walrus.objectId,
      blobUrl: blobUrl?.trim() || bundle.walrus.blobUrl,
      storedAt: bundle.walrus.storedAt ?? new Date().toISOString(),
      verifiedAt: verification.verified ? new Date().toISOString() : undefined,
      error: verification.error,
    };

    return jsonResponse({
      verification,
      walrus,
      aggregatorUrl: normalizeWalrusAggregatorUrl(
        body.aggregatorUrl ?? process.env.WALRUS_AGGREGATOR_URL,
      ),
    });
  } catch (error) {
    return jsonResponse(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 400 },
    );
  }
}

export const Route = createFileRoute("/api/verify-walrus")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => handlePost(request),
    },
  },
});
