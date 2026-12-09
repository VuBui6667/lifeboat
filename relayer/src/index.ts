/**
 * Lifeboat's gasless relayer, hosted as a Cloudflare Worker so the static site (Cloudflare and
 * GitHub Pages) can offer gasless mode too. Same rails as the app's own /api/relay route:
 *
 *  1. Only this Lifeboat (createOfferWithAuthorization / reserveWithAuthorization / claim) and its
 *     Invoices (createWithAuthorization / settle / claimAndSettle).
 *  2. Each signature's nonce is derived on chain from the terms it signs (offerNonce,
 *     reserveNonce), so a request can't change the terms; a bad signature fails the simulation
 *     and costs nothing.
 *  3. Simulated first; only calls that would succeed are sent.
 *  4. Limits in KV: 10 requests a minute per IP, DAILY_TX_LIMIT transactions a day in all.
 *  5. Browsers can call it only from the app's own origins (ALLOWED_ORIGINS).
 *
 * GET  /?chainId=44005  → { enabled, relayer }
 * POST /                → { hash } or { error }
 *
 * The key is the RELAYER_KEY secret: a funded test key that pays gas and never holds tUSD8.
 */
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
import { privateKeyToAccount } from "viem/accounts";
import { aevumTestnet, claimArgs, findPayment, invoicesAbi, lifeboatAbi } from "@aevum-kit/aevum";
import { explain } from "../../web/src/lib/errors";

interface Env {
  STATE: KVNamespace;
  RELAYER_KEY: string;
  LIFEBOAT: string;
  INVOICES: string;
  DAILY_TX_LIMIT: string;
  ALLOWED_ORIGINS: string;
}

const MAX_WINDOW_SECONDS = 3600n;
const PER_IP_PER_MINUTE = 10;
const OPEN = 1;
const RESERVED = 2;
/** About fifty relayed calls' worth of tQDAY (one costs ~0.0002 at 1 gwei). */
const MIN_BALANCE = 10n ** 16n;

const isUint = (v: unknown): v is string => typeof v === "string" && /^\d{1,78}$/.test(v);

function cors(req: Request, env: Env): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const allowed = env.ALLOWED_ORIGINS.split(/\s+/).includes(origin);
  return {
    ...(allowed && { "access-control-allow-origin": origin, vary: "origin" }),
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type",
  };
}

function signatureParts(signature: unknown) {
  if (!(typeof signature === "string" && isHex(signature))) return undefined;
  try {
    const { v, r, s, yParity } = parseSignature(signature);
    return { v: v !== undefined ? Number(v) : 27 + (yParity ?? 0), r, s };
  } catch {
    return undefined;
  }
}

/** Counts one hit in a KV bucket that lives `ttl` seconds; true when it is over `max`. */
async function over(env: Env, key: string, max: number, ttl: number) {
  const n = Number((await env.STATE.get(key)) ?? 0) + 1;
  await env.STATE.put(key, String(n), { expirationTtl: ttl });
  return n > max;
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    try {
      return await handle(req, env);
    } catch (e) {
      // mempool.space and Blockstream both failing, or Aevum's RPC down: say so instead of a bare 500.
      console.error("[relayer]", e);
      return new Response(JSON.stringify({ error: "The relayer couldn't reach Bitcoin's or Aevum's servers. Try again in a minute." }), {
        status: 502,
        headers: { ...cors(req, env), "content-type": "application/json", "cache-control": "no-store" },
      });
    }
  },
};

async function handle(req: Request, env: Env): Promise<Response> {
  {
    const headers = { ...cors(req, env), "content-type": "application/json", "cache-control": "no-store" };
    const send = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
    const fail = (error: string, status = 400) => send({ error }, status);
    if (req.method === "OPTIONS") return new Response(null, { headers });

    const boat = env.LIFEBOAT as Address;
    const invoices = env.INVOICES as Address;
    const key = env.RELAYER_KEY?.trim();
    const account = key && isHex(key.startsWith("0x") ? key : `0x${key}`) ? privateKeyToAccount((key.startsWith("0x") ? key : `0x${key}`) as Hex) : undefined;

    if (req.method === "GET") {
      const chainId = Number(new URL(req.url).searchParams.get("chainId") ?? aevumTestnet.id);
      if (!account || chainId !== aevumTestnet.id) return send({ enabled: false, relayer: account?.address ?? null });
      // Off when it can't pay for a few more calls or hit today's limit, so the app falls back to
      // the wallet before anyone signs.
      const day = new Date().toISOString().slice(0, 10);
      const [balance, sentToday] = await Promise.all([
        createPublicClient({ chain: aevumTestnet, transport: http() }).getBalance({ address: account.address }).catch(() => 0n),
        env.STATE.get(`day:${day}`).then(Number),
      ]);
      const enabled = balance >= MIN_BALANCE && sentToday < Number(env.DAILY_TX_LIMIT || 300);
      return send({ enabled, relayer: account.address });
    }
    if (req.method !== "POST") return fail("Use GET or POST.", 405);
    if (!account) return fail("Gasless mode isn't available right now. Use your wallet instead.", 503);

    const ip = req.headers.get("cf-connecting-ip") ?? "unknown";
    const minute = Math.floor(Date.now() / 60_000);
    if (await over(env, `ip:${ip}:${minute}`, PER_IP_PER_MINUTE, 120)) return fail("Too many requests. Wait a minute.", 429);

    let body: Record<string, unknown>;
    try {
      body = await req.json();
    } catch {
      return fail("Invalid JSON.");
    }
    if (body.chainId !== undefined && Number(body.chainId) !== aevumTestnet.id) return fail("This relayer only serves Aevum testnet.");

    const transport = http();
    const client = createPublicClient({ chain: aevumTestnet, transport });
    const wallet = createWalletClient({ account, chain: aevumTestnet, transport });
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
      if (offer.status !== RESERVED) return fail(offer.status === OPEN ? "This offer has no reservation to settle." : "This offer is already settled or closed.", 409);
      const payment = await findPayment("testnet4", offer.script, res.sats, Number(res.afterHeight));
      if (!payment) return fail("No Bitcoin payment of the exact amount to this address yet.", 409);
      if (payment.height === null) return fail("The payment is in the mempool. It can settle once it is in a block.", 409);
      const a = await claimArgs("testnet4", payment.txid);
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
        const payment = await findPayment("testnet4", offer.script, res.sats, Number(res.afterHeight));
        if (!payment) return fail("No Bitcoin payment of the exact amount to this address yet.", 409);
        if (payment.height === null) return fail("The payment is in the mempool. It can settle once it is in a block.", 409);
        const a = await claimArgs("testnet4", payment.txid);
        functionName = "claimAndSettle";
        args = [id, a.rawTx, a.height, a.siblings, a.index];
      } else {
        functionName = "settle";
        args = [id];
      }
    } else {
      return fail("Unknown action.");
    }

    const day = new Date().toISOString().slice(0, 10);
    const sentToday = Number((await env.STATE.get(`day:${day}`)) ?? 0);
    if (sentToday >= Number(env.DAILY_TX_LIMIT || 300)) return fail("The relayer reached its daily limit. Use your wallet instead.", 503);

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const call = { account, address: target, abi, functionName, args } as any;
      await client.simulateContract(call);
      // Workers share nothing between requests, so the nonce comes from the chain each time,
      // counting pending transactions.
      const nonce = await client.getTransactionCount({ address: account.address, blockTag: "pending" });
      const hash = await wallet.writeContract({ ...call, nonce, type: "legacy" });
      await env.STATE.put(`day:${day}`, String(sentToday + 1), { expirationTtl: 2 * 86400 });
      return send({ hash });
    } catch (e) {
      if (e instanceof BaseError && /insufficient funds/i.test(e.message)) return fail("The relayer is out of gas. Use your wallet for now.", 503);
      if (e instanceof BaseError) {
        const r = e.walk((x) => x instanceof ContractFunctionRevertedError);
        const name = r instanceof ContractFunctionRevertedError ? r.data?.errorName : undefined;
        if (name === "NotConfirmed") return fail("BtcRelay doesn't have enough confirmations for this payment yet. Try again after the next Bitcoin block.", 409);
      }
      return fail(explain(e));
    }
  }
}
