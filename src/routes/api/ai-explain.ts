import { createFileRoute } from "@tanstack/react-router";
import { createDeepSeek } from "@ai-sdk/deepseek";
import { generateText } from "ai";
import type { OutcomeExplanationBundle } from "../../lib/tradetrace/types";

function jsonResponse(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body, null, 2), {
    ...init,
    headers: new Headers({
      "content-type": "application/json; charset=utf-8",
      ...Object.fromEntries(new Headers(init.headers)),
    }),
  });
}

interface AiExplainRequest {
  bundle: OutcomeExplanationBundle;
  locale?: string;
}

function safeDate(value: string | undefined): string {
  if (!value) return "—";
  try {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? "—" : d.toISOString();
  } catch {
    return "—";
  }
}

function formatEvents(bundle: OutcomeExplanationBundle): string {
  return bundle.evidence.events
    .map((e, i) => {
      const time = safeDate(e.timestamp);
      const fields = Object.entries(e.fields)
        .filter(([, v]) => v !== null && v !== undefined)
        .map(([k, v]) => `    ${k}: ${JSON.stringify(v)}`)
        .join("\n");
      return `  [${i + 1}] ${e.type} | ${time}${e.digest ? `\n    digest: ${e.digest}` : ""}${fields ? `\n${fields}` : ""}`;
    })
    .join("\n");
}

function buildPrompt(bundle: OutcomeExplanationBundle, locale: string): string {
  const isChinese = locale === "zh";
  const timeline = formatEvents(bundle);
  const reasons = bundle.explanation.reasons
    .map((r) => `  - ${r.text} (evidence: ${r.evidenceRefs.join(", ") || "none"})`)
    .join("\n");

  const dataSection = isChinese
    ? `## 仓位参数
- 类型: ${bundle.instrument.type}
- 方向: ${bundle.instrument.direction === "UP" ? "看涨" : "看跌"}
- 执行价: ${bundle.instrument.strike || "N/A"}
- 到期: ${bundle.instrument.expiry || "N/A"}
- 结算价: ${bundle.settlement.settlementPrice || "N/A"}
- 结算时间: ${bundle.settlement.settledAt || "N/A"}
- 结果: ${bundle.outcome.status}
- 盈亏: ${bundle.outcome.pnl || "N/A"}
- 赔付: ${bundle.outcome.payout || "N/A"}`
    : `## Position
- Type: ${bundle.instrument.type}
- Direction: ${bundle.instrument.direction === "UP" ? "UP (bullish)" : "DOWN (bearish)"}
- Strike: ${bundle.instrument.strike || "N/A"}
- Expiry: ${bundle.instrument.expiry || "N/A"}
- Settlement: ${bundle.settlement.settlementPrice || "N/A"}
- Settled At: ${bundle.settlement.settledAt || "N/A"}
- Outcome: ${bundle.outcome.status}
- PnL: ${bundle.outcome.pnl || "N/A"}
- Payout: ${bundle.outcome.payout || "N/A"}`;

  const userPrompt = isChinese
    ? `你是 DeepBook Predict 的链上审计分析师。下面是一次 Predict 二元期权交易的完整证据包。

请以专业分析师的口吻，基于链上证据逐项解读这笔交易的执行过程和结果归因。

${dataSection}

## 链上证据时间线
${timeline}

## 确定性规则引擎（Deterministic Rule Engine）推导
${reasons}

请用中文输出分析报告，结构如下：

### 交易头寸
陈述用户开仓的基本参数：方向（UP/DOWN）、执行价（strike）、到期日。引用证据时间线中的开仓事件（position_minted）的 digest。

### 结算过程
- 引用 settlement 数据：结算价、结算时间
- 如有 oracle_prices_updated / oracle_settled 事件，引用其 timestamp 和价格字段
- 说明结算价如何产生

### 结果判定
- 将结算价与执行价做数值比较
- 引用规则引擎推导出的原因
- 给出最终判定结果（WIN/LOSS），以及对应的 PnL 和 payout

### 证据来源
列出本分析引用的链上数据源（DataSourceRef 中的 resource 和 url）。

风格要求：专业、严谨、基于数据。使用 DeFi 标准术语（settlement price、strike price、binary option、payout）。直接陈述事实，不比喻，不冗余。引用具体 digest 和数值。`
    : `You are a DeepBook Predict on-chain audit analyst. Below is the full evidence bundle for a Predict binary options trade.

Write a professional technical analysis based strictly on the on-chain data. This is for an audience of DeFi developers and hackathon judges — use proper terminology, reference specific events and values.

${dataSection}

## On-chain Evidence Timeline
${timeline}

## Deterministic Rule Engine Derivation
${reasons}

Write your analysis in English with the following structure:

### Position Setup
State the user's position parameters: direction (UP/DOWN), strike price, expiry. Reference the position_minted event digest from the timeline.

### Settlement Process
- Reference the settlement price and timestamp
- If oracle_prices_updated / oracle_settled events exist, cite their timestamps and price fields
- Explain how the settlement price was determined on-chain

### Outcome Determination
- Numeric comparison of settlement price vs strike price
- Reference the deterministic rule engine's reasoning
- State the final outcome (WIN/LOSS) with PnL and payout figures

### Data Sources
List the on-chain data sources referenced in this analysis (DataSourceRef resource and URLs).

Style: Professional, rigorous, evidence-based. Use standard DeFi terminology (settlement price, strike price, binary option, payout). State facts directly — no analogies, no fluff. Reference specific digests and numerical values.`;

  return userPrompt;
}

async function handlePost(request: Request) {
  let body: AiExplainRequest = { bundle: null as unknown as OutcomeExplanationBundle };
  try {
    body = (await request.json()) as AiExplainRequest;
  } catch {
    return jsonResponse({ error: "Request body must be JSON" }, { status: 400 });
  }

  if (!body.bundle) {
    return jsonResponse({ error: "bundle is required" }, { status: 400 });
  }

  const locale = body.locale ?? "en";
  const apiKey = process.env.DEEPSEEK_API_KEY;

  if (!apiKey) {
    return jsonResponse({ error: "DEEPSEEK_API_KEY is not configured" }, { status: 500 });
  }

  try {
    const deepseek = createDeepSeek({
      apiKey,
    });

    const prompt = buildPrompt(body.bundle, locale);

    const { text } = await generateText({
      model: deepseek("deepseek-chat"),
      prompt,
    });

    return jsonResponse({ interpretation: text });
  } catch (error) {
    return jsonResponse(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 500 },
    );
  }
}

export const Route = createFileRoute("/api/ai-explain")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => handlePost(request),
    },
  },
});
