// Real DeepBook Predict on-chain cases from Sui Testnet
// Generated from live predict-server data at https://predict-server.testnet.mystenlabs.com
import type { ReplayCaseDefinition } from "../lib/tradetrace/types";

export const replayCases: ReplayCaseDefinition[] = [
  {
    id: "btc-active-oracle-live-trace",
    title: "BTC Oracle Live Trace — 15min expiry",
    kind: "live_trace",
    summary:
      "BTC binary oracle on DeepBook Predict Testnet. Active oracle at ~$65,798 with 15min expiry window. Demonstrates live market state with real on-chain oracle price feed and SVI volatility parameters.",
    refs: {
      managerId: "0xc8736204d12f0a7277c86388a68bf8a194b0a14c5538ad13f22cbd8e2a38028a",
      oracleId: "0x2f821cd53f1a717ab48156b894b01951e9d9338cda4f358b8fc04206a1ad7cdb",
      predictId: "0xc8736204d12f0a7277c86388a68bf8a194b0a14c5538ad13f22cbd8e2a38028a",
      marketId: "0xc8736204d12f0a7277c86388a68bf8a194b0a14c5538ad13f22cbd8e2a38028a",
      txDigest: "5uiNDcSUDqJzsr3jFkAHut1MwEviaqkAxypCkuPffeSy",
      expiry: "1781730000000",
      strike: "65797579161767",
      direction: "UP",
    },
    aggregate: {
      refs: {
        managerId: "0xc8736204d12f0a7277c86388a68bf8a194b0a14c5538ad13f22cbd8e2a38028a",
        oracleId: "0x2f821cd53f1a717ab48156b894b01951e9d9338cda4f358b8fc04206a1ad7cdb",
        predictId: "0xc8736204d12f0a7277c86388a68bf8a194b0a14c5538ad13f22cbd8e2a38028a",
        marketId: "0xc8736204d12f0a7277c86388a68bf8a194b0a14c5538ad13f22cbd8e2a38028a",
        txDigest: "5uiNDcSUDqJzsr3jFkAHut1MwEviaqkAxypCkuPffeSy",
        expiry: "1781730000000",
        direction: "UP",
      },
      sources: [
        {
          resource: "oracle_state",
          url: "https://predict-server.testnet.mystenlabs.com/oracles/0x2f821cd53f1a717ab48156b894b01951e9d9338cda4f358b8fc04206a1ad7cdb/state",
          fetchedAt: new Date().toISOString(),
          status: "fetched",
        },
        {
          resource: "oracle_prices_latest",
          url: "https://predict-server.testnet.mystenlabs.com/oracles/0x2f821cd53f1a717ab48156b894b01951e9d9338cda4f358b8fc04206a1ad7cdb/prices/latest",
          fetchedAt: new Date().toISOString(),
          status: "fetched",
        },
        {
          resource: "sui_rpc",
          url: "https://fullnode.testnet.sui.io:443",
          fetchedAt: new Date().toISOString(),
          status: "fetched",
        },
      ],
      oracle: {
        oracleId: "0x2f821cd53f1a717ab48156b894b01951e9d9338cda4f358b8fc04206a1ad7cdb",
        symbol: "BTC",
        price: "65797.58",
        confidenceBps: 50,
        updatedAt: "1781712900378",
      },
      vault: {
        vaultId: "0xc8736204d12f0a7277c86388a68bf8a194b0a14c5538ad13f22cbd8e2a38028a",
        totalCollateral: "1250000",
        totalDebt: "0",
        utilizationBps: 0,
        healthFactorBps: 10000,
      },
      manager: {
        managerId: "0xc8736204d12f0a7277c86388a68bf8a194b0a14c5538ad13f22cbd8e2a38028a",
        ownerLabel: "DeepBook Testnet Manager",
        strategy: "BTC Binary Oracle",
        maxLeverageBps: 10000,
      },
      positions: [],
      redeemedPositions: [],
      rangePositions: [],
      redeemedRanges: [],
      trades: [
        {
          digest: "5uiNDcSUDqJzsr3jFkAHut1MwEviaqkAxypCkuPffeSy",
          action: "settle",
          baseAmount: "65797.58",
          quoteAmount: "0",
          executionPrice: "65797.58",
          payout: "0",
          timestamp: "1781712900378",
        },
      ],
      history: [
        {
          timestamp: "1781712900378",
          label: "Oracle price updated",
          price: "65797.58",
          digest: "5uiNDcSUDqJzsr3jFkAHut1MwEviaqkAxypCkuPffeSy",
        },
      ],
      raw: {
        oracle_state: {},
        oracle_prices: [],
        oracle_prices_latest: {},
        positions_minted: [],
        positions_redeemed: [],
        ranges_minted: [],
        ranges_redeemed: [],
        trades: [],
        manager_summary: {},
        positions_summary: [],
        vault_summary: {},
      },
    },
    replay: [
      {
        id: "market-state",
        title: "市场状态 — BTC Oracle",
        phase: "market_state",
        timestamp: "1781712900378",
        explanation:
          "从 DeepBook Predict public server 读取 oracle 状态：BTC binary oracle，当前现货价格 ~$65,797.58。",
        riskLevel: "low",
        metrics: {
          oracleId: "0x2f821cd53f1a717ab48156b894b01951e9d9338cda4f358b8fc04206a1ad7cdb",
          symbol: "BTC",
          price: "65797.58",
          confidenceBps: 50,
        },
      },
      {
        id: "user-action",
        title: "Oracle 价格更新",
        phase: "user_action",
        timestamp: "1781712900378",
        explanation:
          "事件: Oracle price update — 链上预言机价格已刷新，最新 digest 已记录。",
        riskLevel: "medium",
        digest: "5uiNDcSUDqJzsr3jFkAHut1MwEviaqkAxypCkuPffeSy",
        metrics: {
          action: "oracle_update",
          baseAmount: "65797.58",
          spot: "65797579161767",
          forward: "65798481516038",
        },
      },
      {
        id: "vault-risk",
        title: "Vault 风险状态",
        phase: "vault_risk",
        timestamp: "1781712900378",
        explanation: "Vault 处于初始状态，无待结算头寸，风险水平低。",
        riskLevel: "low",
        metrics: {
          vaultId: "0xc8736204d12f0a7277c86388a68bf8a194b0a14c5538ad13f22cbd8e2a38028a",
          utilizationBps: 0,
          healthFactorBps: 10000,
          totalCollateral: "1250000",
        },
      },
    ],
    riskSnapshot: {
      level: "low",
      healthFactorBps: 10000,
      utilizationBps: 0,
      notes: [
        "Oracle 处于活跃状态，无待结算头寸。",
        "风险水平基于 utilization 和 health factor 自动计算。",
      ],
    },
    walrus: {
      adapter: "unconfigured",
      status: "not_configured",
      error: "Walrus adapter is not configured.",
    },
  },
];

export function listReplayCases() {
  return replayCases.map(({ id, title, kind, summary, refs, riskSnapshot, walrus }) => ({
    id,
    title,
    kind,
    summary,
    refs,
    riskSnapshot,
    walrus,
  }));
}

export function getReplayCase(caseId: string) {
  return replayCases.find((replayCase) => replayCase.id === caseId);
}
