import { createFileRoute } from "@tanstack/react-router";
import { listReplayCases } from "../../data/replayCases";
import {
  createOutcomeExplanationBundleFromAggregate,
  createOutcomeExplanationDownload,
} from "../../lib/tradetrace/outcomeExplanation";
import { createDeepBookPredictClient } from "../../lib/tradetrace/deepbookPredictClient";
import type {
  Direction,
  OutcomeExplanationBundle,
  TraceObjectRefs,
} from "../../lib/tradetrace/types";
import { UnconfiguredWalrusAdapter } from "../../lib/tradetrace/walrus";

function jsonResponse(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body, null, 2), {
    ...init,
    headers: new Headers({
      "content-type": "application/json; charset=utf-8",
      ...Object.fromEntries(new Headers(init.headers)),
    }),
  });
}

function getParam(url: URL, key: string) {
  return url.searchParams.get(key)?.trim() || undefined;
}

function parseDirection(value?: string): Direction | undefined {
  const normalized = value?.toUpperCase();
  return normalized === "UP" || normalized === "DOWN" ? normalized : undefined;
}

function directionFromEvent(record: Record<string, unknown>) {
  if (typeof record.is_up === "boolean") return record.is_up ? "UP" : "DOWN";
  return parseDirection(typeof record.direction === "string" ? record.direction : undefined);
}

function stringFromRecord(record: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string") return value;
    if (typeof value === "number" || typeof value === "bigint") return String(value);
  }
  return undefined;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function refsFromEvent(record: Record<string, unknown>, txDigest: string): TraceObjectRefs | null {
  const managerId = stringFromRecord(record, ["manager_id", "managerId"]);
  const oracleId = stringFromRecord(record, ["oracle_id", "oracleId"]);
  if (!managerId || !oracleId) return null;
  const lowerStrike = stringFromRecord(record, ["lower_strike", "lowerStrike"]);
  const upperStrike = stringFromRecord(record, ["higher_strike", "upper_strike", "upperStrike"]);
  return {
    managerId,
    oracleId,
    txDigest,
    redeemDigest: txDigest,
    expiry: stringFromRecord(record, ["expiry", "expires_at", "expiresAt"]),
    strike: stringFromRecord(record, ["strike", "strike_price", "strikePrice"]),
    direction: directionFromEvent(record),
    lowerStrike,
    upperStrike,
    predictId: stringFromRecord(record, ["predict_id", "predictId"]),
    marketId: stringFromRecord(record, ["predict_id", "predictId"]),
  };
}

function refsFromUrl(url: URL): TraceObjectRefs | null {
  const managerId = getParam(url, "managerId");
  const oracleId = getParam(url, "oracleId");
  const txDigest = getParam(url, "txDigest");
  if (!managerId || !oracleId) return null;
  return {
    managerId,
    oracleId,
    txDigest,
    redeemDigest: getParam(url, "redeemDigest"),
    expiry: getParam(url, "expiry"),
    strike: getParam(url, "strike"),
    direction: parseDirection(getParam(url, "direction")),
    lowerStrike: getParam(url, "lowerStrike"),
    upperStrike: getParam(url, "upperStrike"),
    predictId: getParam(url, "predictId"),
    vaultId: getParam(url, "vaultId"),
    marketId: getParam(url, "marketId") ?? getParam(url, "predictId"),
    positionId: getParam(url, "positionId"),
  };
}

function partialRefsFromUrl(url: URL): Partial<TraceObjectRefs> {
  return {
    managerId: getParam(url, "managerId") ?? "",
    oracleId: getParam(url, "oracleId") ?? "",
    txDigest: getParam(url, "txDigest"),
    redeemDigest: getParam(url, "redeemDigest"),
    expiry: getParam(url, "expiry"),
    strike: getParam(url, "strike"),
    direction: parseDirection(getParam(url, "direction")),
    lowerStrike: getParam(url, "lowerStrike"),
    upperStrike: getParam(url, "upperStrike"),
    predictId: getParam(url, "predictId"),
    vaultId: getParam(url, "vaultId"),
    marketId: getParam(url, "marketId") ?? getParam(url, "predictId"),
    positionId: getParam(url, "positionId"),
  };
}

function baseUrlFromUrl(url: URL) {
  return url.searchParams.get("baseUrl")?.trim() ?? "";
}

function makeUrl(baseUrl: string, path: string) {
  return `${baseUrl.replace(/\/+$/, "")}${path}`;
}

async function fetchJsonArray(baseUrl: string, path: string) {
  const response = await fetch(makeUrl(baseUrl, path), { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`${path} returned HTTP ${response.status}`);
  const json = (await response.json()) as unknown;
  return Array.isArray(json) ? json.map(asRecord) : [];
}

async function discoverRefsFromDigest(input: {
  baseUrl: string;
  txDigest: string;
}): Promise<TraceObjectRefs | null> {
  const paths = [
    "/positions/redeemed?limit=1000",
    "/positions/minted?limit=1000",
    "/ranges/redeemed?limit=1000",
    "/ranges/minted?limit=1000",
  ];
  for (const path of paths) {
    const events = await fetchJsonArray(input.baseUrl, path);
    const event = events.find((record) => {
      const digest = stringFromRecord(record, ["digest", "txDigest", "tx_digest"]);
      const eventDigest = stringFromRecord(record, ["event_digest", "eventDigest"]);
      return digest === input.txDigest || eventDigest === input.txDigest;
    });
    if (event) return refsFromEvent(event, input.txDigest);
  }
  return null;
}

async function resolveRefs(input: {
  baseUrl: string;
  refs: Partial<TraceObjectRefs>;
}): Promise<TraceObjectRefs | null> {
  if (input.refs.managerId && input.refs.oracleId) {
    return input.refs as TraceObjectRefs;
  }
  if (!input.refs.txDigest) return null;
  const discovered = await discoverRefsFromDigest({
    baseUrl: input.baseUrl,
    txDigest: input.refs.txDigest,
  });
  if (!discovered) return null;
  const definedExtra = Object.fromEntries(
    Object.entries(input.refs).filter(([, v]) => v !== undefined && v !== ""),
  );
  return { ...discovered, ...definedExtra };
}

export async function listTraces() {
  return listReplayCases();
}

export async function getTraceBundle(input: { baseUrl: string; refs: TraceObjectRefs }) {
  const aggregate = await createDeepBookPredictClient({ baseUrl: input.baseUrl }).aggregate(
    input.refs,
  );
  return createOutcomeExplanationBundleFromAggregate(aggregate);
}

export async function getTraceDownload(input: { baseUrl: string; refs: TraceObjectRefs }) {
  const bundle = await getTraceBundle(input);
  return createOutcomeExplanationDownload(bundle);
}

export async function publishTrace(input: { baseUrl: string; refs: TraceObjectRefs }) {
  const bundle = await getTraceBundle(input);
  const walrus = await new UnconfiguredWalrusAdapter().publishOutcomeExplanation(bundle);
  return { ...bundle, walrus } satisfies OutcomeExplanationBundle;
}

async function handleGet(request: Request) {
  const url = new URL(request.url);
  const baseUrl = baseUrlFromUrl(url);
  const refs = refsFromUrl(url) ?? (await resolveRefs({ baseUrl, refs: partialRefsFromUrl(url) }));
  const download =
    url.searchParams.get("download") === "1" || url.searchParams.get("download") === "true";

  if (!refs && !baseUrl) return jsonResponse({ traces: await listTraces() });
  if (!baseUrl) return jsonResponse({ error: "baseUrl is required" }, { status: 400 });
  if (!refs) {
    return jsonResponse(
      { error: "Paste a DeepBook Predict transaction digest, or expand advanced details." },
      { status: 400 },
    );
  }

  if (download) {
    const file = await getTraceDownload({ baseUrl, refs });
    return new Response(file.body, {
      headers: {
        "content-type": file.contentType,
        "content-disposition": `attachment; filename="${file.filename}"`,
      },
    });
  }

  return jsonResponse(await getTraceBundle({ baseUrl, refs }));
}

async function handlePost(request: Request) {
  const url = new URL(request.url);
  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }

  const getValue = (key: string) =>
    (url.searchParams.get(key) ?? (typeof body[key] === "string" ? body[key] : "")).trim();
  const baseUrl = baseUrlFromUrl(url) || getValue("baseUrl");
  const refs =
    refsFromUrl(url) ??
    (await resolveRefs({
      baseUrl,
      refs: {
        managerId: getValue("managerId"),
        oracleId: getValue("oracleId"),
        txDigest: getValue("txDigest") || undefined,
        redeemDigest: getValue("redeemDigest") || undefined,
        expiry: getValue("expiry") || undefined,
        strike: getValue("strike") || undefined,
        direction: parseDirection(getValue("direction")),
        lowerStrike: getValue("lowerStrike") || undefined,
        upperStrike: getValue("upperStrike") || undefined,
        predictId: getValue("predictId") || undefined,
        vaultId: getValue("vaultId") || undefined,
        marketId: getValue("marketId") || getValue("predictId") || undefined,
        positionId: getValue("positionId") || undefined,
      },
    }));

  if (!baseUrl) return jsonResponse({ error: "baseUrl is required" }, { status: 400 });
  if (!refs) {
    return jsonResponse(
      { error: "Paste a DeepBook Predict transaction digest, or expand advanced details." },
      { status: 400 },
    );
  }

  return jsonResponse(await publishTrace({ baseUrl, refs }), { status: 202 });
}

export const Route = createFileRoute("/api/traces")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => handleGet(request),
      POST: async ({ request }: { request: Request }) => handlePost(request),
    },
  },
});
