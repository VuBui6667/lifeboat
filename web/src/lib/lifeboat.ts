"use client";

import { useQuery } from "@tanstack/react-query";
import { formatUnits, type Address, type Hex } from "viem";
import { useReadContract, useReadContracts } from "wagmi";
import { bitcoinTip, btcRelayAbi, findPayment, lifeboatAbi, scriptToAddress, TUSD8_DECIMALS } from "@aevum-kit/aevum";
import { bitcoinNetwork } from "./env";
import { useNetwork } from "./network";

export const STATUS = ["None", "Open", "Reserved", "Filled", "Cancelled"] as const;
export type StatusName = (typeof STATUS)[number];

export type Offer = {
  id: bigint;
  maker: Address;
  status: StatusName;
  reservations: number;
  priceSats: bigint;
  amount: bigint;
  script: Hex;
  address: string;
  filledTx: Hex;
};

/** The deployed contracts on the network the app is on (undefined until configured). */
export function useContracts() {
  const { net } = useNetwork();
  return { net, chainId: net.chain.id, boat: net.lifeboat, relay: net.relay };
}

const toOffer = (id: bigint, o: { maker: Address; status: number; reservations: number; priceSats: bigint; amount: bigint; script: Hex; filledTx: Hex }): Offer => ({
  id,
  maker: o.maker,
  status: STATUS[o.status] ?? "None",
  reservations: o.reservations,
  priceSats: o.priceSats,
  amount: o.amount,
  script: o.script,
  address: scriptToAddress(o.script, bitcoinNetwork) ?? "(unsupported script)",
  filledTx: o.filledTx,
});

/** BtcRelay's tip next to Bitcoin's real tip. */
export function useRelayStatus() {
  const { relay, chainId } = useContracts();
  const tip = useReadContract({
    address: relay,
    abi: btcRelayAbi,
    functionName: "tip",
    chainId,
    query: { enabled: Boolean(relay), refetchInterval: 15_000 },
  });
  const btc = useQuery({ queryKey: ["btc-tip", bitcoinNetwork], queryFn: () => bitcoinTip(bitcoinNetwork), refetchInterval: 30_000 });
  const [height, hash, time] = tip.data ?? [];
  return {
    relayHeight: height,
    relayHash: hash,
    relayTime: time,
    bitcoinHeight: btc.data,
    behind: height !== undefined && btc.data !== undefined ? Math.max(0, btc.data - Number(height)) : undefined,
    isLoading: tip.isLoading,
    error: tip.error ?? btc.error,
  };
}

/** The newest `limit` offers, newest first. */
export function useOffers(limit = 50) {
  const { boat, chainId } = useContracts();
  const count = useReadContract({
    address: boat,
    abi: lifeboatAbi,
    functionName: "offerCount",
    chainId,
    query: { enabled: Boolean(boat), refetchInterval: 15_000 },
  });
  const n = Number(count.data ?? 0n);
  const ids = Array.from({ length: Math.min(n, limit) }, (_, i) => BigInt(n - i));
  const offers = useReadContracts({
    contracts: ids.map((id) => ({ address: boat, abi: lifeboatAbi, functionName: "offer", args: [id], chainId }) as const),
    query: { enabled: Boolean(boat) && ids.length > 0, refetchInterval: 15_000 },
  });
  const list: Offer[] = [];
  offers.data?.forEach((r, i) => {
    if (r.status === "success") list.push(toOffer(ids[i], r.result as Parameters<typeof toOffer>[1]));
  });
  return { offers: list, isLoading: count.isLoading || offers.isLoading, error: count.error ?? offers.error, refetch: offers.refetch };
}

/** One offer with its reservation, window and bond. */
export function useOffer(id: bigint | undefined) {
  const { boat, chainId } = useContracts();
  const enabled = Boolean(boat) && id !== undefined;
  const base = { address: boat, abi: lifeboatAbi, chainId } as const;
  const q = useReadContracts({
    contracts: [
      { ...base, functionName: "offer", args: [id ?? 0n] },
      { ...base, functionName: "reservation", args: [id ?? 0n] },
      { ...base, functionName: "windowOf", args: [id ?? 0n] },
      { ...base, functionName: "bondFor", args: [id ?? 0n] },
      { ...base, functionName: "minConfirmations" },
      { ...base, functionName: "token" },
    ],
    query: { enabled, refetchInterval: 10_000 },
  });
  const [o, r, w, b, c, t] = q.data ?? [];
  const offer = o?.status === "success" && id !== undefined ? toOffer(id, o.result as Parameters<typeof toOffer>[1]) : undefined;
  const reservation = r?.status === "success" && r.result.taker !== "0x0000000000000000000000000000000000000000" ? r.result : undefined;
  const window = w?.status === "success" ? { left: w.result[0], expirable: w.result[1] } : undefined;
  return {
    offer: offer && offer.status !== "None" ? offer : undefined,
    reservation,
    window,
    bond: b?.status === "success" ? b.result : undefined,
    minConfirmations: c?.status === "success" ? c.result : undefined,
    token: t?.status === "success" ? (t.result as Address) : undefined,
    isLoading: q.isLoading,
    error: q.error,
    refetch: q.refetch,
  };
}

/** The Bitcoin payment a reservation asks for, polled from mempool.space. */
export function usePayment(offer: Offer | undefined, sats: bigint | undefined, after: bigint | undefined) {
  return useQuery({
    queryKey: ["payment", bitcoinNetwork, offer?.script, sats?.toString(), after?.toString()],
    queryFn: () => findPayment(bitcoinNetwork, offer!.script, sats!, Number(after)),
    enabled: Boolean(offer && sats !== undefined && after !== undefined && offer.status === "Reserved"),
    refetchInterval: 20_000,
  });
}

// ---------- formatting ----------

export const usd8 = (v: bigint | undefined) =>
  v === undefined ? "…" : Number(formatUnits(v, TUSD8_DECIMALS)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 });

export const sats = (v: bigint | number | undefined) => (v === undefined ? "…" : Number(v).toLocaleString("en-US"));

export const short = (s: string, n = 6) => (s.length > 2 * n + 3 ? `${s.slice(0, n + (s.startsWith("0x") ? 2 : 0))}…${s.slice(-n)}` : s);

/** Price of one bitcoin in tUSD8 implied by an offer. */
export const impliedPrice = (amount: bigint, priceSats: bigint) =>
  priceSats === 0n ? "…" : (Number(formatUnits(amount, TUSD8_DECIMALS)) / (Number(priceSats) / 1e8)).toLocaleString("en-US", { maximumFractionDigits: 0 });

/**
 * Where the gasless relayer answers: this app's own /api/relay by default. The static build (GitHub
 * and Cloudflare Pages) has no server, so it sets NEXT_PUBLIC_RELAYER_URL to empty or to a relayer
 * hosted elsewhere.
 */
const RELAYER_URL = process.env.NEXT_PUBLIC_RELAYER_URL ?? "/api/relay";

/** POST to the gasless relayer. */
export async function relay(body: Record<string, unknown>): Promise<{ hash: Hex }> {
  const res = await fetch(RELAYER_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body, (_, v) => (typeof v === "bigint" ? v.toString() : v)),
  });
  const json = (await res.json().catch(() => ({}))) as { hash?: Hex; error?: string };
  if (!res.ok || !json.hash) throw new Error(json.error ?? `Relayer answered ${res.status}`);
  return { hash: json.hash };
}

/** Whether this deployment runs a gasless relayer for the current network. */
export function useGasless() {
  const { chainId } = useContracts();
  const q = useQuery({
    queryKey: ["gasless", chainId],
    queryFn: async () =>
      RELAYER_URL ? ((await (await fetch(`${RELAYER_URL}?chainId=${chainId}`)).json()) as { enabled: boolean }).enabled : false,
    staleTime: 60_000,
  });
  return q.data === true;
}
