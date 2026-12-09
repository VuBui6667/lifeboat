// Bitcoin helpers shared by the web app and the keeper bot: segwit addresses <-> output scripts,
// mempool.space (Esplora) reads, and the claim arguments Lifeboat.claim takes.
// Nothing here is trusted on chain: BtcRelay and Lifeboat check every byte again.
import { type Hex } from "viem";

export type BitcoinNetwork = "testnet4" | "mainnet";

export const esploraFor = (network: BitcoinNetwork) =>
  network === "mainnet" ? "https://mempool.space/api" : "https://mempool.space/testnet4/api";

export const explorerFor = (network: BitcoinNetwork) =>
  network === "mainnet" ? "https://mempool.space" : "https://mempool.space/testnet4";

const hrpFor = (network: BitcoinNetwork) => (network === "mainnet" ? "bc" : "tb");

// ---------------------------------------------------------------------------------------------
// Bech32 / bech32m (BIP-173, BIP-350)
// ---------------------------------------------------------------------------------------------

const CHARSET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
const GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
const BECH32_CONST = 1;
const BECH32M_CONST = 0x2bc830a3;

function polymod(values: number[]): number {
  let chk = 1;
  for (const v of values) {
    const top = chk >>> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i++) if ((top >>> i) & 1) chk ^= GEN[i];
  }
  return chk >>> 0;
}

const hrpExpand = (hrp: string) => [
  ...Array.from(hrp, (c) => c.charCodeAt(0) >> 5),
  0,
  ...Array.from(hrp, (c) => c.charCodeAt(0) & 31),
];

function convertBits(data: number[], from: number, to: number, pad: boolean): number[] | null {
  let acc = 0;
  let bits = 0;
  const out: number[] = [];
  const maxv = (1 << to) - 1;
  for (const value of data) {
    if (value < 0 || value >> from) return null;
    acc = (acc << from) | value;
    bits += from;
    while (bits >= to) {
      bits -= to;
      out.push((acc >> bits) & maxv);
    }
  }
  if (pad) {
    if (bits) out.push((acc << (to - bits)) & maxv);
  } else if (bits >= from || (acc << (to - bits)) & maxv) {
    return null;
  }
  return out;
}

/** The output script (scriptPubKey) that pays a native segwit or taproot address, or null. */
export function addressToScript(address: string, network: BitcoinNetwork): Hex | null {
  if (address !== address.toLowerCase() && address !== address.toUpperCase()) return null;
  const a = address.toLowerCase();
  const sep = a.lastIndexOf("1");
  if (sep < 1 || sep + 7 > a.length || a.length > 90) return null;
  const hrp = a.slice(0, sep);
  if (hrp !== hrpFor(network)) return null;
  const data: number[] = [];
  for (const c of a.slice(sep + 1)) {
    const v = CHARSET.indexOf(c);
    if (v < 0) return null;
    data.push(v);
  }
  const check = polymod([...hrpExpand(hrp), ...data]);
  const version = data[0];
  if (version > 16) return null;
  if (check !== (version === 0 ? BECH32_CONST : BECH32M_CONST)) return null;
  const program = convertBits(data.slice(1, -6), 5, 8, false);
  if (!program || program.length < 2 || program.length > 40) return null;
  if (version === 0 && program.length !== 20 && program.length !== 32) return null;
  const op = version === 0 ? 0 : 0x50 + version;
  return `0x${[op, program.length, ...program].map((b) => b.toString(16).padStart(2, "0")).join("")}`;
}

/** The segwit or taproot address of an output script, or null for other scripts. */
export function scriptToAddress(script: Hex, network: BitcoinNetwork): string | null {
  const b = hexToBytes(script);
  if (b.length < 4 || b[1] !== b.length - 2) return null;
  const version = b[0] === 0 ? 0 : b[0] >= 0x51 && b[0] <= 0x60 ? b[0] - 0x50 : -1;
  if (version < 0) return null;
  const hrp = hrpFor(network);
  const data = [version, ...(convertBits([...b.slice(2)], 8, 5, true) ?? [])];
  const mod = polymod([...hrpExpand(hrp), ...data, 0, 0, 0, 0, 0, 0]) ^ (version === 0 ? BECH32_CONST : BECH32M_CONST);
  const checksum = Array.from({ length: 6 }, (_, i) => (mod >>> (5 * (5 - i))) & 31);
  return `${hrp}1${[...data, ...checksum].map((v) => CHARSET[v]).join("")}`;
}

// ---------------------------------------------------------------------------------------------
// Hex
// ---------------------------------------------------------------------------------------------

const HEX = /^(?:[0-9a-f]{2})*$/;
export const HEX64 = /^[0-9a-f]{64}$/;

export function hexToBytes(hex: string): Uint8Array {
  const h = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (!HEX.test(h)) throw new Error("not hex");
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(h.slice(2 * i, 2 * i + 2), 16);
  return out;
}

export const bytesToHex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

/** Bitcoin shows hashes byte-reversed ("display order"); headers and contracts use internal order. */
export const reverseHex = (hex: string) => bytesToHex(hexToBytes(hex).reverse());

// ---------------------------------------------------------------------------------------------
// mempool.space (Esplora)
// ---------------------------------------------------------------------------------------------

/** Esplora servers to ask, in order: mempool.space, then Blockstream when it is slow or down. */
const esplorasFor = (network: BitcoinNetwork) => [
  esploraFor(network),
  network === "mainnet" ? "https://blockstream.info/api" : "https://blockstream.info/testnet4/api",
];

async function getText(url: string): Promise<string> {
  // Paths under mempool.space fall back to Blockstream, which serves the same Esplora API.
  const [first, second] = esplorasFor(url.startsWith(esploraFor("mainnet")) ? "mainnet" : "testnet4");
  const urls = url.startsWith(first) ? [url, second + url.slice(first.length)] : [url];
  let last: unknown;
  for (const u of urls) {
    try {
      // A stalled connection must not hang a keeper forever.
      const res = await fetch(u, { headers: { accept: "text/plain, application/json" }, signal: AbortSignal.timeout(12_000) });
      if (res.status === 404 || res.status === 400) throw Object.assign(new Error(`${u}: ${res.status}`), { final: true });
      if (!res.ok) throw new Error(`${u}: ${res.status}`);
      return (await res.text()).trim();
    } catch (e) {
      last = e;
      if ((e as { final?: boolean }).final) break; // the server answered: the other one would say the same
    }
  }
  throw last;
}

async function getJSON<T>(url: string): Promise<T> {
  return JSON.parse(await getText(url)) as T;
}

export async function bitcoinTip(network: BitcoinNetwork): Promise<number> {
  return Number(await getText(`${esploraFor(network)}/blocks/tip/height`));
}

export async function blockHashAt(network: BitcoinNetwork, height: number): Promise<string> {
  const hash = await getText(`${esploraFor(network)}/block-height/${height}`);
  if (!HEX64.test(hash)) throw new Error("unexpected block hash");
  return hash;
}

export async function rawHeader(network: BitcoinNetwork, blockHash: string): Promise<string> {
  const header = await getText(`${esploraFor(network)}/block/${blockHash}/header`);
  if (!/^[0-9a-f]{160}$/.test(header)) throw new Error("unexpected header");
  return header;
}

type EsploraTx = {
  txid: string;
  status: { confirmed: boolean; block_height?: number; block_hash?: string; block_time?: number };
  vout: { scriptpubkey: string; value: number }[];
};

export type Payment = { txid: string; height: number | null; blockHash?: string; time?: number };

/**
 * The payment Lifeboat will accept for a reservation: a transaction paying exactly `sats` to
 * `script`, mined in a block above `after`. The oldest match wins, so a later duplicate can't
 * hide the one that counts. An unconfirmed match is returned only when there is no confirmed one.
 */
export async function findPayment(
  network: BitcoinNetwork,
  script: Hex,
  sats: bigint,
  after: number,
): Promise<Payment | null> {
  const address = scriptToAddress(script, network);
  if (!address) return null;
  const want = script.slice(2).toLowerCase();
  const base = `${esploraFor(network)}/address/${address}`;
  const txs = await getJSON<EsploraTx[]>(`${base}/txs`);
  let page = txs.filter((t) => t.status.confirmed);
  for (let i = 0; i < 6 && page.length >= 25 && (page[page.length - 1].status.block_height ?? 0) > after; i++) {
    page = await getJSON<EsploraTx[]>(`${base}/txs/chain/${page[page.length - 1].txid}`);
    txs.push(...page);
  }
  let pending: Payment | null = null;
  let best: Payment | null = null;
  for (const tx of txs) {
    if (!HEX64.test(tx.txid)) continue;
    const paid = tx.vout.filter((o) => o.scriptpubkey === want).reduce((s, o) => s + BigInt(o.value), 0n);
    if (paid !== sats) continue;
    if (!tx.status.confirmed) {
      pending ??= { txid: tx.txid, height: null };
      continue;
    }
    const height = tx.status.block_height ?? 0;
    if (height > after && (!best || height < (best.height ?? Infinity))) {
      best = { txid: tx.txid, height, blockHash: tx.status.block_hash, time: tx.status.block_time };
    }
  }
  return best ?? pending;
}

/** Arguments for Lifeboat.claim: raw transaction, Merkle siblings in internal order, position. */
export async function claimArgs(network: BitcoinNetwork, txid: string) {
  const base = esploraFor(network);
  const raw = await getText(`${base}/tx/${txid}/hex`);
  if (!HEX.test(raw)) throw new Error("unexpected transaction data");
  const proof = await getJSON<{ block_height: number; merkle: string[]; pos: number }>(`${base}/tx/${txid}/merkle-proof`);
  if (!proof.merkle.every((h) => HEX64.test(h)) || !Number.isSafeInteger(proof.pos)) {
    throw new Error("unexpected proof data");
  }
  return {
    rawTx: `0x${raw}` as Hex,
    height: BigInt(proof.block_height),
    siblings: proof.merkle.map((h) => `0x${reverseHex(h)}` as Hex),
    index: BigInt(proof.pos),
  };
}

/** A BIP-21 payment URI (amount in BTC), for QR codes. */
export function bip21(address: string, sats: bigint, label = "Lifeboat"): string {
  const btc = `${sats / 100_000_000n}.${(sats % 100_000_000n).toString().padStart(8, "0")}`.replace(/\.?0+$/, "");
  return `bitcoin:${address}?amount=${btc}&label=${encodeURIComponent(label)}`;
}
