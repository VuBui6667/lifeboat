import { readFileSync } from "node:fs";
import { NextResponse } from "next/server";
import {
  BaseError,
  ContractFunctionRevertedError,
  createPublicClient,
  createWalletClient,
  http,
  isAddress,
  isHex,
  parseSignature,
  type Address,
  type Hex,
} from "viem";
import { nonceManager, privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";
import { aevumFork, claimArgs, findPayment, invoicesAbi, isAnvilAccount, lifeboatAbi, localAnvil } from "@aevum-kit/aevum";
import { bitcoinNetwork, defaultNetwork, networkByChainId, type Network } from "@/lib/env";
import { explain } from "@/lib/errors";

/**
 * Lifeboat's gasless relayer. Makers and takers only sign EIP-3009 messages; this route submits
 * them and pays the gas. It also settles a reservation on request (anyone may call claim, and
 * the tUSD8 always goes to the taker).
 *
 * Every transaction costs the relayer's gas, so the rails, in order:
 *  1. Only this app's Lifeboat (createOfferWithAuthorization / reserveWithAuthorization / claim) and its
 *     Invoices (createWithAuthorization / settle / claimAndSettle).
 *  2. Each signature's nonce is derived on chain from the terms it signs (offerNonce, reserveNonce),
 *     so a request can't change the terms; a bad signature fails the simulation and costs nothing.
 *  3. Simulated first; only calls that would succeed are sent.
 *  4. Rate limits per IP, and a daily cap. The limits live in memory: fine for one server,
 *     not for serverless instances (move them to a shared store before relying on them there).
 *
 * The key comes from RELAYER_KEY_FILE (a file holding a test key) or RELAYER_PRIVATE_KEY.
 */
export const runtime = "nodejs";

const MAX_WINDOW_SECONDS = 3600n;
const PER_IP_PER_MINUTE = 10;
const DAILY_TX_LIMIT = Number(process.env.RELAYER_DAILY_TX_LIMIT ?? 500);
const LOCAL_CHAINS = new Set<number>([localAnvil.id, aevumFork.id]);

let cachedAccount: PrivateKeyAccount | null | undefined;
function relayer(): PrivateKeyAccount | undefined {
  if (cachedAccount !== undefined) return cachedAccount ?? undefined;
  let raw = process.env.RELAYER_PRIVATE_KEY?.trim();
  const file = process.env.RELAYER_KEY_FILE?.trim();
  if (!raw && file) {
    try {
      raw = readFileSync(file, "utf8").trim();
    } catch {
      raw = undefined;
    }
  }
  const key = (raw?.startsWith("0x") ? raw : `0x${raw ?? ""}`) as Hex;
  cachedAccount = raw && isHex(key) && key.length === 66 ? privateKeyToAccount(key, { nonceManager }) : null;
  return cachedAccount ?? undefined;
}

function usable(account: PrivateKeyAccount | undefined, net: Network) {
  if (!account) return undefined;
  if (isAnvilAccount(account.address) && !LOCAL_CHAINS.has(net.chain.id)) return undefined;
  return account;
}

const hits = new Map<string, number[]>();
function limited(bucket: string, max: number) {
  const now = Date.now();
  const recent = (hits.get(bucket) ?? []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(bucket, recent);
  return recent.length > max;
}

let day = "";
let sentToday = 0;
function overDailyLimit() {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) [day, sentToday] = [today, 0];
  return sentToday >= DAILY_TX_LIMIT;
}

function clientIp(req: Request) {
  const trusted = process.env.TRUSTED_IP_HEADER?.trim().toLowerCase();
  if (trusted) return req.headers.get(trusted)?.split(",")[0]?.trim() || "unknown";
  return req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || req.headers.get("x-real-ip")?.trim() || "unknown";
}

const isUint = (v: unknown): v is string => typeof v === "string" && /^\d{1,78}$/.test(v);
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

function signatureParts(signature: unknown) {
  if (!(typeof signature === "string" && isHex(signature))) return undefined;
  try {
    const { v, r, s, yParity } = parseSignature(signature);
    return { v: v !== undefined ? Number(v) : 27 + (yParity ?? 0), r, s };
  } catch {
    return undefined;
  }
}

/** GET /api/relay?chainId=… says whether gasless mode works on that network. */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("chainId");
  const net = id ? networkByChainId(Number(id)) : defaultNetwork;
  const account = net ? usable(relayer(), net) : undefined;
  return NextResponse.json({ enabled: Boolean(account && net?.lifeboat), relayer: account?.address ?? null });
}

export async function POST(req: Request) {
  if (limited(`ip:${clientIp(req)}`, PER_IP_PER_MINUTE)) return fail("Too many requests. Wait a minute.", 429);
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return fail("Invalid JSON.");
  }
  const net = body.chainId ? networkByChainId(Number(body.chainId)) : defaultNetwork;
  if (!net) return fail("This network isn't enabled in the app.");
  const account = usable(relayer(), net);
  const boat = net.lifeboat;
  const invoices = net.invoices;
  if (!account || !boat) return fail("Gasless mode isn't available right now. Use your wallet instead.", 503);
  if (overDailyLimit()) return fail("The relayer reached its daily limit. Use your wallet instead.", 503);

  const transport = http();
  const client = createPublicClient({ chain: net.chain, transport });
  const wallet = createWalletClient({ account, chain: net.chain, transport });
  const now = BigInt(Math.floor(Date.now() / 1000));

  let args: readonly unknown[];
  let functionName: "createOfferWithAuthorization" | "reserveWithAuthorization" | "claim" | "createWithAuthorization" | "settle" | "claimAndSettle";
  let target: Address = boat;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let abi: any = lifeboatAbi;
  if (body.action === "offer") {
    const { maker, amount, priceSats, script, validAfter, validBefore } = body;
    const sig = signatureParts(body.signature);
    if (
      !(typeof maker === "string" && isAddress(maker)) || !isUint(amount) || !isUint(priceSats) ||
      !(typeof script === "string" && isHex(script) && script.length <= 70) ||
      !isUint(validAfter) || !isUint(validBefore) || !sig
    ) {
      return fail("Malformed offer.");
    }
    if (BigInt(validBefore) > now + MAX_WINDOW_SECONDS) return fail("Signature window is too long (max 1 hour).");
    functionName = "createOfferWithAuthorization";
    args = [maker, BigInt(amount), BigInt(priceSats), script, BigInt(validAfter), BigInt(validBefore), sig.v, sig.r, sig.s];
  } else if (body.action === "reserve") {
    const { id, taker, validAfter, validBefore } = body;
    const sig = signatureParts(body.signature);
    if (!isUint(id) || !(typeof taker === "string" && isAddress(taker)) || !isUint(validAfter) || !isUint(validBefore) || !sig) {
      return fail("Malformed reservation.");
    }
    if (BigInt(validBefore) > now + MAX_WINDOW_SECONDS) return fail("Signature window is too long (max 1 hour).");
    functionName = "reserveWithAuthorization";
    args = [BigInt(id), taker, BigInt(validAfter), BigInt(validBefore), sig.v, sig.r, sig.s];
  } else if (body.action === "claim") {
    if (!isUint(body.id)) return fail("Malformed claim.");
    const id = BigInt(body.id);
    const [offer, res] = await Promise.all([
      client.readContract({ address: boat, abi: lifeboatAbi, functionName: "offer", args: [id] }),
      client.readContract({ address: boat, abi: lifeboatAbi, functionName: "reservation", args: [id] }),
    ]);
    if (offer.status !== 2) return fail("This offer has no reservation to settle.", 409);
    const payment = await findPayment(bitcoinNetwork, offer.script, res.sats, Number(res.afterHeight));
    if (!payment) return fail("No Bitcoin payment of the exact amount to this address yet.", 409);
    if (payment.height === null) return fail("The payment is in the mempool. It can settle once it is in a block.", 409);
    const a = await claimArgs(bitcoinNetwork, payment.txid);
    functionName = "claim";
    args = [id, a.rawTx, a.height, a.siblings, a.index];
  } else if (body.action === "invoice") {
    const { merchant, offerId, memo, validAfter, validBefore } = body;
    const sig = signatureParts(body.signature);
    if (!invoices) return fail("Invoices aren't deployed here.", 503);
    if (
      !(typeof merchant === "string" && isAddress(merchant)) || !isUint(offerId) || typeof memo !== "string" || memo.length > 120 ||
      !isUint(validAfter) || !isUint(validBefore) || !sig
    ) {
      return fail("Malformed invoice.");
    }
    if (BigInt(validBefore) > now + MAX_WINDOW_SECONDS) return fail("Signature window is too long (max 1 hour).");
    [target, abi, functionName] = [invoices, invoicesAbi, "createWithAuthorization"];
    args = [merchant, BigInt(offerId), memo, BigInt(validAfter), BigInt(validBefore), sig.v, sig.r, sig.s];
  } else if (body.action === "invoice-settle") {
    if (!invoices) return fail("Invoices aren't deployed here.", 503);
    if (!isUint(body.id)) return fail("Malformed invoice settle.");
    const id = BigInt(body.id);
    const inv = await client.readContract({ address: invoices, abi: invoicesAbi, functionName: "invoice", args: [id] });
    if (inv.state !== 1) return fail(inv.state === 0 ? "There is no such invoice." : "This invoice is already settled.", 409);
    const [offer, res] = await Promise.all([
      client.readContract({ address: boat, abi: lifeboatAbi, functionName: "offer", args: [inv.offerId] }),
      client.readContract({ address: boat, abi: lifeboatAbi, functionName: "reservation", args: [inv.offerId] }),
    ]);
    [target, abi] = [invoices, invoicesAbi];
    if (offer.status === 2 && offer.reservations === inv.reservation) {
      const payment = await findPayment(bitcoinNetwork, offer.script, res.sats, Number(res.afterHeight));
      if (!payment) return fail("No Bitcoin payment of the exact amount to this address yet.", 409);
      if (payment.height === null) return fail("The payment is in the mempool. It can settle once it is in a block.", 409);
      const a = await claimArgs(bitcoinNetwork, payment.txid);
      functionName = "claimAndSettle";
      args = [id, a.rawTx, a.height, a.siblings, a.index];
    } else {
      functionName = "settle";
      args = [id];
    }
  } else {
    return fail("Unknown action.");
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const call = { account, address: target, abi, functionName, args } as any;
    await client.simulateContract(call);
    const hash = await wallet.writeContract({ ...call, type: "legacy" });
    sentToday++;
    return NextResponse.json({ hash });
  } catch (e) {
    if (e instanceof BaseError && /insufficient funds/i.test(e.message)) {
      console.error("[relay] relayer is out of gas", account.address);
      return fail("The relayer is out of gas. Use your wallet for now.", 503);
    }
    if (e instanceof BaseError) {
      const r = e.walk((x) => x instanceof ContractFunctionRevertedError);
      const name = r instanceof ContractFunctionRevertedError ? r.data?.errorName : undefined;
      if (name === "NotConfirmed") return fail("BtcRelay doesn't have enough confirmations for this payment yet. Try again after the next Bitcoin block.", 409);
    }
    return fail(explain(e));
  }
}
