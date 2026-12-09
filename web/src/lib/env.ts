import { isAddress, type Address, type Chain } from "viem";
import { aevumFork, aevumTestnet, localAnvil } from "@aevum-kit/aevum";

export type NetworkKey = "aevum" | "fork" | "local";

export interface Network {
  key: NetworkKey;
  /** Short name for the network switcher. */
  label: string;
  chain: Chain;
  /** Lifeboat and its BtcRelay on this network, if deployed. */
  lifeboat?: Address;
  relay?: Address;
  /** Only scan events from this block onward. */
  deployBlock?: bigint;
  /** Explorer links only make sense on the real testnet. */
  hasExplorer: boolean;
  /** The demo maker's Purser (smart account) and the agent selling through it, if deployed. */
  purser?: Address;
  agent?: Address;
}

const address = (v: string | undefined): Address | undefined => (v && isAddress(v.trim()) ? (v.trim() as Address) : undefined);
const block = (v: string | undefined): bigint | undefined => (v && /^\d+$/.test(v.trim()) ? BigInt(v.trim()) : undefined);

// NEXT_PUBLIC_* values must be written out in full so Next.js can inline them into the browser bundle.
const all: Record<NetworkKey, Network> = {
  aevum: {
    key: "aevum",
    label: "Aevum testnet",
    chain: aevumTestnet,
    // The public deployment; override with env vars for your own.
    lifeboat: address(process.env.NEXT_PUBLIC_LIFEBOAT_AEVUM) ?? "0x024F685603fC93dbd2206879127B789231748EeD",
    relay: address(process.env.NEXT_PUBLIC_RELAY_AEVUM) ?? "0xA8e04358Fcb14ECfE292f772A9e31F5189a905Fd",
    deployBlock: block(process.env.NEXT_PUBLIC_DEPLOY_BLOCK_AEVUM) ?? 5267041n,
    hasExplorer: true,
    purser: address(process.env.NEXT_PUBLIC_PURSER_AEVUM) ?? "0x7e1214629095525534df02a45feb9ef9ad9e5445",
    agent: address(process.env.NEXT_PUBLIC_AGENT_AEVUM) ?? "0xa9a3ac704905Bb445aEec9699F558aDdAc6C4e88",
  },
  fork: {
    key: "fork",
    label: "Local fork",
    chain: aevumFork,
    lifeboat: address(process.env.NEXT_PUBLIC_LIFEBOAT_FORK),
    relay: address(process.env.NEXT_PUBLIC_RELAY_FORK),
    deployBlock: block(process.env.NEXT_PUBLIC_DEPLOY_BLOCK_FORK),
    hasExplorer: false,
  },
  local: {
    key: "local",
    label: "Local anvil",
    chain: localAnvil,
    lifeboat: address(process.env.NEXT_PUBLIC_LIFEBOAT_LOCAL),
    relay: address(process.env.NEXT_PUBLIC_RELAY_LOCAL),
    deployBlock: undefined,
    hasExplorer: false,
  },
};

const requested = (process.env.NEXT_PUBLIC_NETWORKS ?? "aevum")
  .split(",")
  .map((k) => k.trim())
  .filter((k): k is NetworkKey => k in all);

/** The networks the app offers, in the order of NEXT_PUBLIC_NETWORKS. The first one is the default. */
export const networks: [Network, ...Network[]] = (() => {
  const keys = [...new Set(requested)];
  const list = (keys.length ? keys : (["aevum"] as NetworkKey[])).map((k) => all[k]);
  return list as [Network, ...Network[]];
})();

export const defaultNetwork = networks[0];

export function networkByChainId(chainId: number | undefined): Network | undefined {
  return networks.find((n) => n.chain.id === chainId);
}

export function networkByKey(key: string | null | undefined): Network | undefined {
  return networks.find((n) => n.key === key);
}

export const walletConnectProjectId = process.env.NEXT_PUBLIC_WC_PROJECT_ID || undefined;

/** The Bitcoin network BtcRelay follows. */
export const bitcoinNetwork = (process.env.NEXT_PUBLIC_BITCOIN === "mainnet" ? "mainnet" : "testnet4") as "mainnet" | "testnet4";
