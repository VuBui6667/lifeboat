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
  /** Invoices: a merchant asks for tUSD8 and the customer pays in bitcoin. */
  invoices?: Address;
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
    lifeboat: address(process.env.NEXT_PUBLIC_LIFEBOAT_AEVUM) ?? "0x01c3e20dd144aCAde095048BfcA6e57C8Da17954",
    relay: address(process.env.NEXT_PUBLIC_RELAY_AEVUM) ?? "0x7311208D068DB4ca61946E120C047D65508a1feA",
    deployBlock: block(process.env.NEXT_PUBLIC_DEPLOY_BLOCK_AEVUM) ?? 5294587n,
    hasExplorer: true,
    purser: address(process.env.NEXT_PUBLIC_PURSER_AEVUM) ?? "0x57f110deced4d065d453f9b84c049a12c7d1ba99",
    agent: address(process.env.NEXT_PUBLIC_AGENT_AEVUM) ?? "0xa9a3ac704905Bb445aEec9699F558aDdAc6C4e88",
    invoices: address(process.env.NEXT_PUBLIC_INVOICES_AEVUM) ?? "0x82b5F19A746Fd598E3BE75B8Ed15Cc9C09877573",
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
