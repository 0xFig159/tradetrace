import { createFileRoute } from "@tanstack/react-router";
import { serializeOutcomeExplanationBundle } from "../../lib/tradetrace/outcomeExplanation";
import type { OutcomeExplanationBundle } from "../../lib/tradetrace/types";

const PUBLISHER =
  process.env.WALRUS_PUBLISHER_URL ?? "https://publisher.walrus-testnet.walrus.space";

function jsonResponse(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body, null, 2), {
    ...init,
    headers: new Headers({
      "content-type": "application/json; charset=utf-8",
      ...Object.fromEntries(new Headers(init.headers)),
    }),
  });
}

type WalrusStoreResponse = {
  newlyCreated?: {
    blobObject?: {
      id?: string;
      blobId?: string;
      certifiedEpoch?: number;
      storage?: { endEpoch?: number };
    };
  };
  alreadyCertified?: {
    blobId?: string;
    event?: { txDigest?: string; eventSeq?: string };
    endEpoch?: number;
  };
};

async function handlePost(request: Request) {
  let body: { bundle?: OutcomeExplanationBundle } = {};
  try {
    body = (await request.json()) as { bundle?: OutcomeExplanationBundle };
  } catch {
    return jsonResponse({ error: "Request body must be JSON" }, { status: 400 });
  }

  if (!body.bundle) {
    return jsonResponse({ error: "bundle is required" }, { status: 400 });
  }

  try {
    const bundleText = serializeOutcomeExplanationBundle(body.bundle);

    const publishResponse = await fetch(`${PUBLISHER.replace(/\/+$/, "")}/v1/blobs?epochs=5`, {
      method: "PUT",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: bundleText,
    });

    if (!publishResponse.ok) {
      const errorText = await publishResponse.text();
      return jsonResponse(
        { error: `Walrus publish failed: HTTP ${publishResponse.status} — ${errorText}` },
        { status: 502 },
      );
    }

    const receipt = (await publishResponse.json()) as WalrusStoreResponse;
    const blobId = receipt.newlyCreated?.blobObject?.blobId ?? receipt.alreadyCertified?.blobId;

    if (!blobId) {
      return jsonResponse(
        { error: `Walrus response did not include blobId: ${JSON.stringify(receipt)}` },
        { status: 502 },
      );
    }

    return jsonResponse({
      blobId,
      objectId: receipt.newlyCreated?.blobObject?.id,
      proofId: receipt.alreadyCertified?.event?.txDigest,
      receipt,
    });
  } catch (error) {
    return jsonResponse(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    );
  }
}

export const Route = createFileRoute("/api/publish-walrus")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => handlePost(request),
    },
  },
});
