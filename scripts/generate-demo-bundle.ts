import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { createDeepBookPredictClient } from "../src/lib/tradetrace/deepbookPredictClient";
import {
  createOutcomeExplanationBundleFromAggregate,
  serializeOutcomeExplanationBundle,
} from "../src/lib/tradetrace/outcomeExplanation";
import type { TraceObjectRefs } from "../src/lib/tradetrace/types";

const BASE_URL = "https://predict-server.testnet.mystenlabs.com";
const OUTPUT = "demo/deepbook-predict-loss-outcome.tradetrace.json";

const refs: TraceObjectRefs = {
  predictId: "0xc8736204d12f0a7277c86388a68bf8a194b0a14c5538ad13f22cbd8e2a38028a",
  managerId: "0xba50ff5602171c8e42c4e32bc9886c614f3bc369bcec052e2a017120c5e335bd",
  oracleId: "0x8938bb676ad8164a245ab1772c7db9edb7731220e564b2597be8ceb0ae969a59",
  txDigest: "DpM4Bnk5sZv5jLonAbwqnoYazhkKqi7GbQyLS46jE4Gt",
  redeemDigest: "DpM4Bnk5sZv5jLonAbwqnoYazhkKqi7GbQyLS46jE4Gt",
  expiry: "1781524800000",
  strike: "65038000000000",
  direction: "DOWN",
};

const aggregate = await createDeepBookPredictClient({ baseUrl: BASE_URL }).aggregate(refs);
const bundle = createOutcomeExplanationBundleFromAggregate(aggregate, new Date().toISOString());

await mkdir(dirname(OUTPUT), { recursive: true });
await writeFile(OUTPUT, serializeOutcomeExplanationBundle(bundle));

console.log(
  JSON.stringify(
    {
      output: OUTPUT,
      id: bundle.id,
      status: bundle.outcome.status,
      payout: bundle.outcome.payout,
      settlementPrice: bundle.settlement.settlementPrice,
      strike: bundle.instrument.strike,
      direction: bundle.instrument.direction,
      evidenceHash: bundle.integrity.canonicalJsonHash,
      dataSources: bundle.evidence.sources.length,
    },
    null,
    2,
  ),
);
