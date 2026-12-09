"use client";

import { useQuery } from "@tanstack/react-query";
import { useReadContracts } from "wagmi";
import { AGENT_IDENTITY_ADDRESS, erc20Abi, links, purserAbi, TUSD8_ADDRESS } from "@aevum-kit/aevum";
import { useNetwork } from "./network";

/** The demo Purser and its agent's mandate, read from the contract. */
export function useDesk() {
  const { net } = useNetwork();
  const purser = net.purser;
  const agent = net.agent;
  const chainId = net.chain.id;
  const enabled = Boolean(purser && agent);
  const q = useReadContracts({
    contracts: [
      { address: purser, abi: purserAbi, functionName: "mandate", args: [agent!], chainId },
      { address: purser, abi: purserAbi, functionName: "room", args: [agent!], chainId },
      { address: purser, abi: purserAbi, functionName: "owner", chainId },
      { address: TUSD8_ADDRESS, abi: erc20Abi, functionName: "balanceOf", args: [purser!], chainId },
    ],
    query: { enabled, refetchInterval: 15_000 },
  });
  const [m, r, o, b] = q.data ?? [];
  return {
    net,
    purser,
    agent,
    mandate: m?.status === "success" ? m.result : undefined,
    live: r?.status === "success" ? r.result[0] : undefined,
    left: r?.status === "success" ? r.result[1] : undefined,
    owner: o?.status === "success" ? o.result : undefined,
    balance: b?.status === "success" ? b.result : undefined,
    isLoading: q.isLoading,
    failed: q.isError,
    refetch: q.refetch,
  };
}

export type AuditRow = {
  key: string;
  block: number;
  time?: string;
  tx: string;
  /** "event": something the contract did; "refused": a call it reverted. */
  kind: "event" | "refused";
  name: string;
  from?: string;
  params: Record<string, string>;
};

type BlockscoutLog = {
  block_number: number;
  index: number;
  transaction_hash: string;
  decoded: { method_call: string; parameters: { name: string; value: unknown }[] } | null;
};
type BlockscoutTx = {
  hash: string;
  block_number: number;
  timestamp: string;
  result: string;
  status: string;
  method: string | null;
  from: { hash: string };
  revert_reason: { method_call?: string } | null;
};

const api = (path: string) => `${links.explorer}/api/v2${path}`;

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`explorer: HTTP ${r.status}`);
  return r.json() as Promise<T>;
}

/**
 * Purser's on-chain audit trail, from the block explorer (the contract is verified there, so it
 * decodes both the events and the custom errors of refused calls).
 */
export function useAudit(purser: string | undefined) {
  return useQuery({
    queryKey: ["purser-audit", purser],
    enabled: Boolean(purser),
    refetchInterval: 30_000,
    queryFn: async (): Promise<AuditRow[]> => {
      const [logs, txs] = await Promise.all([
        getJson<{ items: BlockscoutLog[] }>(api(`/addresses/${purser}/logs`)),
        getJson<{ items: BlockscoutTx[] }>(api(`/addresses/${purser}/transactions?filter=to`)),
      ]);
      const times = new Map(txs.items.map((t) => [t.hash, t.timestamp]));
      const rows: AuditRow[] = [];
      for (const l of logs.items) {
        if (!l.decoded) continue;
        rows.push({
          key: `${l.transaction_hash}-${l.index}`,
          block: l.block_number,
          time: times.get(l.transaction_hash),
          tx: l.transaction_hash,
          kind: "event",
          name: l.decoded.method_call.split("(")[0],
          params: Object.fromEntries(l.decoded.parameters.map((p) => [p.name, String(p.value)])),
        });
      }
      for (const t of txs.items) {
        if (t.status === "ok") continue;
        rows.push({
          key: t.hash,
          block: t.block_number,
          time: t.timestamp,
          tx: t.hash,
          kind: "refused",
          name: (t.revert_reason?.method_call ?? t.result).replace(/\(\)$/, ""),
          from: t.from.hash,
          params: { call: t.method ?? "?" },
        });
      }
      return rows.sort((a, b) => b.block - a.block || (a.kind === "refused" ? 1 : -1));
    },
  });
}

export const identityUrl = (agentId: bigint | string) => `${links.explorer}/token/${AGENT_IDENTITY_ADDRESS}/instance/${agentId}`;
