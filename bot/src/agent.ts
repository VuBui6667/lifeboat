// The Purser agent: sells its owner's tUSD8 for bitcoin at the market price, inside the mandate the
// owner granted on chain. Every INTERVAL seconds it:
//   1. checks its mandate is live (not revoked, not expired, still tied to its ERC-8004 identity);
//   2. reads the BTC/USD price from mempool.space and asks the market plus SPREAD in satoshis per
//      tUSD8, holding off when that is under the owner's floor;
//   3. reprices its open offers that drifted more than REPRICE from that ask (cancel, then post
//      again to a fresh approved address) and leaves reserved ones alone;
//   4. tops the book up to OFFERS open offers of SIZE tUSD8 while its cap and the Purser allow.
//
// The agent decides; Purser enforces. It cannot pay the bitcoin anywhere but the owner's approved
// addresses, sell under the floor, exceed its cap or act after revocation, whatever it is told.
//
// Env: KEY_FILE (the agent's test key), PURSER, PURSER_BLOCK (its deploy block), LIFEBOAT,
//      SIZE (tUSD8 per offer, default 1), OFFERS (default 2), SPREAD (default 0.01),
//      REPRICE (default 0.03), INTERVAL (seconds, default 120), ONCE=1, LOOP_MINUTES.
import { formatUnits, keccak256 as keccak, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { erc20Abi, getLogsChunked, lifeboatAbi, purserAbi, scriptToAddress, TUSD8_ADDRESS } from "@aevum-kit/aevum";
import { client, log, readKey, revertName, send } from "./wallet";

const env = (name: string, fallback?: string) => {
  const v = process.env[name]?.trim() || fallback;
  if (!v) throw new Error(`Missing ${name}`);
  return v;
};
const PURSER = env("PURSER") as Address;
const LIFEBOAT = env("LIFEBOAT", "0x01c3e20dd144aCAde095048BfcA6e57C8Da17954") as Address;
const SIZE = BigInt(Math.round(Number(env("SIZE", "1")) * 1e6));
const OFFERS = Number(env("OFFERS", "2"));
const SPREAD = Number(env("SPREAD", "0.01"));
const REPRICE = Number(env("REPRICE", "0.03"));
const INTERVAL = Number(env("INTERVAL", "120")) * 1000;
const LOOP_UNTIL = process.env.LOOP_MINUTES ? Date.now() + Number(process.env.LOOP_MINUTES) * 60_000 : 0;
const agent = privateKeyToAccount(readKey(env("KEY_FILE")));

const OPEN = 1;

let scanned = BigInt(env("PURSER_BLOCK")) - 1n;
const mine = new Set<bigint>(); // offers this agent posted
const payouts: Hex[] = []; // every script the owner approved, in order

/** Picks up new Purser events since the last round. */
async function scan() {
  const tip = await client.getBlockNumber({ cacheTime: 0 });
  if (tip <= scanned) return;
  const [posted, added] = await Promise.all([
    getLogsChunked(client, { address: PURSER, event: purserEvent("OfferPosted"), args: { agent: agent.address }, fromBlock: scanned + 1n, toBlock: tip }),
    getLogsChunked(client, { address: PURSER, event: purserEvent("PayoutAdded"), fromBlock: scanned + 1n, toBlock: tip }),
  ]);
  for (const l of posted) mine.add((l as unknown as { args: { offerId: bigint } }).args.offerId);
  for (const l of added) payouts.push((l as unknown as { args: { script: Hex } }).args.script);
  scanned = tip;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const purserEvent = (name: string) => purserAbi.find((x) => x.type === "event" && x.name === name) as any;

async function satsPerDollar() {
  const r = await fetch("https://mempool.space/api/v1/prices", { signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`price feed: HTTP ${r.status}`);
  const { USD } = (await r.json()) as { USD: number };
  if (!(USD > 1000)) throw new Error(`price feed: odd BTC price ${USD}`);
  return { usd: USD, sats: 1e8 / USD };
}

async function freshPayout(): Promise<Hex | null> {
  for (const s of payouts) {
    const [allowed, used] = await Promise.all([
      client.readContract({ address: PURSER, abi: purserAbi, functionName: "payoutAllowed", args: [keccak(s)] }),
      client.readContract({ address: LIFEBOAT, abi: lifeboatAbi, functionName: "offerByScript", args: [keccak(s)] }),
    ]);
    if (allowed && used === 0n) return s;
  }
  return null;
}

async function round() {
  await scan();
  const [m, room] = await Promise.all([
    client.readContract({ address: PURSER, abi: purserAbi, functionName: "mandate", args: [agent.address] }),
    client.readContract({ address: PURSER, abi: purserAbi, functionName: "room", args: [agent.address] }),
  ]);
  if (!room[0]) {
    log(`mandate not live (revoked, expired or identity moved): doing nothing`);
    return;
  }
  let left = room[1];
  const { usd, sats } = await satsPerDollar();
  const ask = BigInt(Math.ceil(sats * (1 + SPREAD))); // satoshis per whole tUSD8
  if (ask < m.minSatsPerToken) {
    log(`BTC $${usd}: market ask ${ask} sats/tUSD8 is under the owner's floor ${m.minSatsPerToken}; holding`);
    return;
  }

  let active = 0;
  for (const id of [...mine].sort((a, b) => Number(a - b))) {
    const o = await client.readContract({ address: LIFEBOAT, abi: lifeboatAbi, functionName: "offer", args: [id] });
    // Only open offers count toward OFFERS: a reserved one is a taker's (or an invoice's) now, and the
    // book should still show seats. The cap and the Purser's balance bound how many there are.
    if (o.status !== OPEN) continue;
    const perToken = (o.priceSats * 1_000_000n) / o.amount;
    const drift = Math.abs(Number(perToken - ask)) / Number(ask);
    if (drift <= REPRICE) {
      active++;
      continue;
    }
    try {
      const { hash } = await send(agent, PURSER, purserAbi, "cancel", [id]);
      left += o.amount;
      log(`offer ${id}: ${perToken} sats/tUSD8 is ${(drift * 100).toFixed(1)}% off the market ${ask}; withdrawn to reprice ${hash}`);
    } catch (e) {
      log(`offer ${id}: cancel refused: ${revertName(e)}`); // reserved in the meantime: leave it
      active++;
    }
  }

  const balance = await client.readContract({ address: TUSD8_ADDRESS, abi: erc20Abi, functionName: "balanceOf", args: [PURSER] });
  let cash = balance;
  while (active < OFFERS) {
    if (left < SIZE) return log(`cap reached: ${formatUnits(left, 6)} tUSD8 left of the mandate`);
    if (cash < SIZE) return log(`Purser holds ${formatUnits(cash, 6)} tUSD8, under one offer of ${formatUnits(SIZE, 6)}`);
    const script = await freshPayout();
    if (!script) return log("no approved payout address left: the owner needs to add some");
    const priceSats = (ask * SIZE) / 1_000_000n;
    try {
      const { hash, result } = await send(agent, PURSER, purserAbi, "postAsAgent", [SIZE, priceSats, script]);
      mine.add(result as bigint);
      log(`posted offer ${result}: ${formatUnits(SIZE, 6)} tUSD8 for ${priceSats} sats (BTC $${usd}) to ${scriptToAddress(script, "testnet4")} ${hash}`);
    } catch (e) {
      return log(`post refused: ${revertName(e)}`);
    }
    active++;
    left -= SIZE;
    cash -= SIZE;
  }
}

log(`agent ${agent.address} for Purser ${PURSER}`);
for (;;) {
  try {
    await Promise.race([round(), new Promise((_, no) => setTimeout(() => no(new Error("round timed out")), 5 * 60_000))]);
  } catch (e) {
    log(`round failed: ${revertName(e)}`);
  }
  if (process.env.ONCE || (LOOP_UNTIL && Date.now() + INTERVAL > LOOP_UNTIL)) break;
  await new Promise((r) => setTimeout(r, INTERVAL));
}
process.exit(0);
