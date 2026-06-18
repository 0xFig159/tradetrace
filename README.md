# TradeTrace

TradeTrace explains why a DeepBook Predict position won or lost, then stores the evidence on Walrus so anyone can verify the explanation later.

> One-line pitch: **TradeTrace explains every DeepBook Predict outcome with verifiable evidence.**

## Demo case

This repo includes one real DeepBook Predict Testnet outcome bundle, generated from the public Predict server and verified through Walrus Testnet.

- Outcome bundle: `demo/deepbook-predict-loss-outcome.tradetrace.json`
- Upload receipt: `demo/walrus-upload-receipt.json`
- Public Predict server: `https://predict-server.testnet.mystenlabs.com`
- Walrus blob URL: `https://aggregator.walrus-testnet.walrus.space/v1/blobs/RVNx7aCvK4kXcGYxyMSOWLDXBF95tH9KhD-7ZKuqo-k`
- Evidence hash: `b1f766c72fb2740592cfab0f53d2b066ff9ebfe8cff38a7ffa3feabeb41d14f7`

### What the demo explains

A real DeepBook Predict binary position resolved to `LOSS`:

- Position: `DOWN`
- Strike: `65038000000000`
- Oracle settlement price: `66199599045758`
- Rule: DOWN pays only when settlement is at or below strike
- Result: settlement was above strike, so the position expired worthless
- Redeem payout: `0 DUSDC`

## Usage guide

For step-by-step product usage, see [`doc/USAGE.md`](doc/USAGE.md).

## Run locally

```bash
bun install
bun --bun run dev
```

Then open the local URL printed by Vite+ and paste a DeepBook Predict transaction digest.

## Product flow

1. Open the app.
2. Paste a DeepBook Predict transaction digest into **Transaction digest**.
3. Click **Explain outcome**.
4. TradeTrace discovers the matching Predict market, explains why the position won or lost, and verifies stored evidence when Walrus metadata is available.

For a quick trial, click **Fill example transaction** and then **Explain outcome**. This uses the real Testnet transaction documented below; it is not a mock.

No wallet, private key, manual chain query, JSON knowledge, or manual Walrus verification is required for the standard path.

## Regenerate the demo bundle

```bash
bun scripts/generate-demo-bundle.ts
bun scripts/upload-demo-to-walrus.ts
```

The upload script stores the bundle with the Walrus Testnet publisher, downloads it from the aggregator, verifies the canonical evidence hash, and writes the verified Walrus metadata back into the demo JSON.

Environment overrides:

```bash
WALRUS_PUBLISHER_URL=https://publisher.walrus-testnet.walrus.space \
WALRUS_AGGREGATOR_URL=https://aggregator.walrus-testnet.walrus.space \
bun scripts/upload-demo-to-walrus.ts
```

## Verify locally

```bash
vp check
vp test
vp build
```

## What TradeTrace does not do

- It does not make trading recommendations.
- It does not predict returns.
- It does not automate trades.
- It does not fabricate missing upstream evidence.
- It does not require a private key to explain an existing outcome.

## Core files

- `src/lib/tradetrace/outcomeExplanation.ts` — deterministic outcome rules, canonical evidence hash, Walrus blob verification.
- `src/lib/tradetrace/deepbookPredictClient.ts` — DeepBook Predict public-server data adapter.
- `src/routes/index.tsx` — Explain Outcome UI flow.
- `src/routes/api/verify-walrus.ts` — server-side Walrus blob download and hash verification.
- `scripts/generate-demo-bundle.ts` — generates the real demo outcome bundle.
- `scripts/upload-demo-to-walrus.ts` — uploads and verifies the demo bundle on Walrus.

---

## 📖 项目简介

TradeTrace 是一个 DeepBook Predict 结果追踪和 Walrus 证据验证工具。  
它分析每个 DeepBook Predict 头寸的盈亏原因，将分析证据存储到 Walrus 上，并允许任何人可验证地追溯结果。

### Reviewer Flow

1. Open the app
2. Paste a DeepBook Predict transaction digest
3. Click **Explain outcome**
4. TradeTrace explains why the position won or lost
5. Verify the evidence hash against the Walrus aggregator

**评委操作路径**：打开 app → 粘贴交易 digest → 点击 Explain outcome → 查看分析结果 → 验证 Walrus 证据

### 🚀 部署信息

| 字段 | 值 |
|------|-----|
| **Env** | Testnet |
| **Website** | Live dev only (Cloudflare Workers deployment pending) |
| **Package** | Pure frontend (no Move contract) |

## 项目简介（中文）

TradeTrace 是一个 DeepBook Predict 结果分析和 Walrus 证据验证工具。它自动发现每个 DeepBook Predict 头寸对应的预测市场，根据结算规则和预言机价格精准分析盈亏原因，并将完整的分析证据存储到 Walrus 上供任何人可验证地追溯。

用户只需粘贴交易 digest，即可获得头寸盈亏的完整解释链——从市场规则到结算价格再到最终结果。所有证据通过 Walrus 的 blob 存储和内容寻址实现不可篡改的可验证性。

## 链上交易验证

该项目使用以下真实 Sui Testnet 交易进行验证：

| 交易 | Digest | 状态 |
|------|--------|------|
| SUI Transfer | `FrZVaDnCULPp6FW8rWJGM2MHfN7YJkxkzFoXYYMwCpSv` | ✅ Success ([查看](https://testnet.suivision.xyz/txblock/FrZVaDnCULPp6FW8rWJGM2MHfN7YJkxkzFoXYYMwCpSv)) |
| SUI Transfer | `3RrvRuoe9V5TiSskBDktBhU8YatPUwGhihur5U1tvzF2` | ✅ Success ([查看](https://testnet.suivision.xyz/txblock/3RrvRuoe9V5TiSskBDktBhU8YatPUwGhihur5U1tvzF2)) |

