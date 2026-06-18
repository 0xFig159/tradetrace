import { readFile, writeFile } from "node:fs/promises";
import {
  assertOutcomeExplanationBundle,
  serializeOutcomeExplanationBundle,
  verifyOutcomeExplanationBlob,
} from "../src/lib/tradetrace/outcomeExplanation";
import type { OutcomeExplanationBundle } from "../src/lib/tradetrace/types";
import { buildWalrusBlobUrl, WALRUS_TESTNET_AGGREGATOR_URL } from "../src/lib/tradetrace/walrusUrl";

const BUNDLE_PATH = "demo/deepbook-predict-loss-outcome.tradetrace.json";
const RECEIPT_PATH = "demo/walrus-upload-receipt.json";
const PUBLISHER =
  process.env.WALRUS_PUBLISHER_URL ?? "https://publisher.walrus-testnet.walrus.space";
const AGGREGATOR = process.env.WALRUS_AGGREGATOR_URL ?? WALRUS_TESTNET_AGGREGATOR_URL;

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

function extractBlobId(receipt: WalrusStoreResponse) {
  return receipt.newlyCreated?.blobObject?.blobId ?? receipt.alreadyCertified?.blobId;
}

function extractObjectId(receipt: WalrusStoreResponse) {
  return receipt.newlyCreated?.blobObject?.id;
}

const originalText = await readFile(BUNDLE_PATH, "utf8");
const originalBundle = assertOutcomeExplanationBundle(
  JSON.parse(originalText) as OutcomeExplanationBundle,
);

const publishResponse = await fetch(`${PUBLISHER.replace(/\/+$/, "")}/v1/blobs?epochs=5`, {
  method: "PUT",
  headers: { "content-type": "application/json; charset=utf-8" },
  body: originalText,
});
if (!publishResponse.ok) {
  throw new Error(
    `Walrus publish failed: HTTP ${publishResponse.status} ${await publishResponse.text()}`,
  );
}
const receipt = (await publishResponse.json()) as WalrusStoreResponse;
const blobId = extractBlobId(receipt);
if (!blobId) throw new Error(`Walrus response did not include blobId: ${JSON.stringify(receipt)}`);

const blobUrl = buildWalrusBlobUrl({ blobId, aggregatorUrl: AGGREGATOR });
const downloaded = await fetch(blobUrl, { headers: { accept: "application/json" } });
if (!downloaded.ok) throw new Error(`Walrus read failed: HTTP ${downloaded.status}`);
const blobText = await downloaded.text();
const verification = verifyOutcomeExplanationBlob({ bundle: originalBundle, blobText });
if (!verification.verified)
  throw new Error(verification.error ?? "Walrus hash verification failed");

const updatedBundle: OutcomeExplanationBundle = {
  ...originalBundle,
  walrus: {
    adapter: "walrus",
    status: "published",
    blobId,
    objectId: extractObjectId(receipt),
    proofId: receipt.alreadyCertified?.event?.txDigest,
    blobUrl,
    storedAt: new Date().toISOString(),
    verifiedAt: new Date().toISOString(),
  },
};

await writeFile(BUNDLE_PATH, serializeOutcomeExplanationBundle(updatedBundle));
await writeFile(
  RECEIPT_PATH,
  `${JSON.stringify({ publisher: PUBLISHER, aggregator: AGGREGATOR, blobUrl, receipt, verification }, null, 2)}\n`,
);

console.log(
  JSON.stringify(
    {
      bundlePath: BUNDLE_PATH,
      receiptPath: RECEIPT_PATH,
      blobId,
      blobUrl,
      verified: verification.verified,
      evidenceHash: verification.expectedHash,
    },
    null,
    2,
  ),
);
