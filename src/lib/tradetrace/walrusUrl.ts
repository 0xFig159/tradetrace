export const WALRUS_TESTNET_AGGREGATOR_URL = "https://aggregator.walrus-testnet.walrus.space";
export const WALRUS_MAINNET_AGGREGATOR_URL = "https://aggregator.walrus-mainnet.walrus.space";

export function normalizeWalrusAggregatorUrl(aggregatorUrl?: string) {
  return (aggregatorUrl?.trim() || WALRUS_TESTNET_AGGREGATOR_URL).replace(/\/+$/, "");
}

export function buildWalrusBlobUrl(input: { blobId: string; aggregatorUrl?: string }) {
  const blobId = input.blobId.trim();
  if (!blobId) throw new Error("Walrus blobId is required");
  return `${normalizeWalrusAggregatorUrl(input.aggregatorUrl)}/v1/blobs/${encodeURIComponent(blobId)}`;
}
