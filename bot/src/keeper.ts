// Lifeboat keeper. Every INTERVAL seconds it:
//   1. reads BtcRelay's tip and the Bitcoin tip from mempool.space, finds the highest height
//      where both agree (that handles Bitcoin reorgs), and submits the missing headers;
//   2. for every reserved offer, looks for the Bitcoin payment the reservation asks for and,
//      once BtcRelay has it with enough confirmations, submits Lifeboat.claim;
//   3. with INVOICES set, settles every invoice whose offer was filled (the tUSD8 goes to its
//      merchant) or whose reservation lapsed.
//
// The keeper only carries data. BtcRelay and Lifeboat check every header and proof themselves,
// and claim always pays the reserving taker, so a keeper can be slow but cannot lie or steal.
// Anyone can run one. It needs a little tQDAY for gas and nothing else.
//
// Env: KEY_FILE (file holding a test private key; never put the key itself in .env),
//      RELAY, LIFEBOAT, INVOICES (optional), RPC_URL (default Aevum testnet), BITCOIN (testnet4),
//      INTERVAL (seconds, default 60), BATCH (headers per transaction, default 40), ONCE=1,
//      LOOP_MINUTES (stop after this long; GitHub Actions runs it in back-to-back jobs).
import { readFileSync } from "node:fs";
import {
  BaseError,
  ContractFunctionRevertedError,
  createPublicClient,
  createWalletClient,
  http,
  isAddress,
  type Address,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import {
  aevumFork,
  aevumTestnet,
  bitcoinTip,
  blockHashAt,
  btcRelayAbi,
  claimArgs,
  findPayment,
  invoicesAbi,
  lifeboatAbi,
  localAnvil,
  rawHeader,
  reverseHex,
  type BitcoinNetwork,
} from "@aevum-kit/aevum";

const env = (name: string, fallback?: string) => {
  const v = process.env[name]?.trim() || fallback;
  if (!v) throw new Error(`Missing ${name}`);
  return v;
};
const address = (name: string) => {
  const v = env(name);
  if (!isAddress(v)) throw new Error(`${name} is not an address`);
  return v as Address;
};

const RELAY = address("RELAY");
const LIFEBOAT = address("LIFEBOAT");
const INVOICES = process.env.INVOICES ? address("INVOICES") : undefined;
const NETWORK = env("BITCOIN", "testnet4") as BitcoinNetwork;
const INTERVAL = Number(env("INTERVAL", "60")) * 1000;
const BATCH = Number(env("BATCH", "40"));
const MAX_PER_ROUND = 400; // headers per round, so one round never runs for long
const LOOP_UNTIL = process.env.LOOP_MINUTES ? Date.now() + Number(process.env.LOOP_MINUTES) * 60_000 : 0;
const ROUND_TIMEOUT = 5 * 60_000; // a round that takes longer is abandoned and retried next interval
const rpcUrl = env("RPC_URL", aevumTestnet.rpcUrls.default.http[0]);

const key = readFileSync(env("KEY_FILE"), "utf8").trim();
const account = privateKeyToAccount((key.startsWith("0x") ? key : `0x${key}`) as Hex);

const probe = createPublicClient({ transport: http(rpcUrl) });
const chainId = await probe.getChainId();
const chain = chainId === aevumTestnet.id ? aevumTestnet : chainId === aevumFork.id ? aevumFork : { ...localAnvil, id: chainId };
const client = createPublicClient({ chain, transport: http(rpcUrl) });
const wallet = createWalletClient({ account, chain, transport: http(rpcUrl) });

const log = (...args: unknown[]) => console.log(new Date().toISOString().slice(0, 19), ...args);

/** Sends a legacy transaction (what Aevum's own tools use) and waits for it. */
async function send(functionName: string, contract: Address, abi: typeof btcRelayAbi | typeof lifeboatAbi | typeof invoicesAbi, args: unknown[]) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { request } = await client.simulateContract({ account, address: contract, abi, functionName, args, type: "legacy" } as any);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const hash = await wallet.writeContract(request as any);
  const receipt = await client.waitForTransactionReceipt({ hash, timeout: 120_000 });
  if (receipt.status !== "success") throw new Error(`${functionName} reverted: ${hash}`);
  return { hash, gasUsed: receipt.gasUsed };
}

const revertName = (e: unknown) => {
  if (e instanceof BaseError) {
    const r = e.walk((x) => x instanceof ContractFunctionRevertedError);
    if (r instanceof ContractFunctionRevertedError) return r.data?.errorName ?? r.shortMessage;
    return e.shortMessage;
  }
  return String(e);
};

// ---------------------------------------------------------------------------------------------

async function syncRelay() {
  const [relayTip, checkpoint, btcTip] = await Promise.all([
    client.readContract({ address: RELAY, abi: btcRelayAbi, functionName: "tipHeight" }),
    client.readContract({ address: RELAY, abi: btcRelayAbi, functionName: "checkpointHeight" }),
    bitcoinTip(NETWORK),
  ]);
  // Highest height where the relay and Bitcoin agree.
  let common = Number(relayTip < BigInt(btcTip) ? relayTip : BigInt(btcTip));
  for (;;) {
    if (common < Number(checkpoint)) throw new Error("relay diverged below its checkpoint");
    const [stored, real] = await Promise.all([
      client.readContract({ address: RELAY, abi: btcRelayAbi, functionName: "blockAt", args: [BigInt(common)] }),
      blockHashAt(NETWORK, common),
    ]);
    if (stored.hash === `0x${reverseHex(real)}`) break;
    log(`relay block ${common} is not on Bitcoin's best chain; stepping back`);
    common--;
  }
  const target = Math.min(btcTip, common + MAX_PER_ROUND);
  if (target <= common) return;
  if (common < Number(relayTip)) log(`reorg: replacing relay blocks above ${common}`);

  for (let parent = common; parent < target; ) {
    const end = Math.min(parent + BATCH, target);
    const headers: string[] = [];
    for (let h = parent + 1; h <= end; h++) headers.push(await rawHeader(NETWORK, await blockHashAt(NETWORK, h)));
    try {
      const { hash, gasUsed } = await send("submitHeaders", RELAY, btcRelayAbi, [BigInt(parent), `0x${headers.join("")}`]);
      log(`relay ${parent + 1}..${end} (${headers.length} headers, ${gasUsed} gas) ${hash}`);
    } catch (e) {
      // NotHeavier: Bitcoin's best chain moved under us (testnet4 reorgs min-difficulty blocks
      // often). The next round starts again from the common height.
      log(`submitHeaders ${parent + 1}..${end} failed: ${revertName(e)}`);
      return;
    }
    parent = end;
  }
}

async function settle() {
  const count = await client.readContract({ address: LIFEBOAT, abi: lifeboatAbi, functionName: "offerCount" });
  for (let id = 1n; id <= count; id++) {
    const offer = await client.readContract({ address: LIFEBOAT, abi: lifeboatAbi, functionName: "offer", args: [id] });
    if (offer.status !== 2) continue; // Reserved
    const res = await client.readContract({ address: LIFEBOAT, abi: lifeboatAbi, functionName: "reservation", args: [id] });
    const payment = await findPayment(NETWORK, offer.script, res.sats, Number(res.afterHeight));
    if (!payment) continue;
    if (payment.height === null) {
      log(`offer ${id}: payment ${payment.txid} seen, waiting for a block`);
      continue;
    }
    try {
      const a = await claimArgs(NETWORK, payment.txid);
      const { hash } = await send("claim", LIFEBOAT, lifeboatAbi, [id, a.rawTx, a.height, a.siblings, a.index]);
      log(`offer ${id}: filled by ${payment.txid} ${hash}`);
    } catch (e) {
      const why = revertName(e);
      if (why === "NotConfirmed") log(`offer ${id}: payment ${payment.txid} at ${payment.height}, waiting for confirmations`);
      else log(`offer ${id}: claim failed: ${why}`);
    }
  }
}

async function settleInvoices() {
  if (!INVOICES) return;
  const count = await client.readContract({ address: INVOICES, abi: invoicesAbi, functionName: "invoiceCount" });
  for (let id = 1n; id <= count; id++) {
    const inv = await client.readContract({ address: INVOICES, abi: invoicesAbi, functionName: "invoice", args: [id] });
    if (inv.state !== 1) continue; // Waiting
    const offer = await client.readContract({ address: LIFEBOAT, abi: lifeboatAbi, functionName: "offer", args: [inv.offerId] });
    if (offer.reservations === inv.reservation && offer.status === 2) continue; // still waiting for the customer
    try {
      const { hash } = await send("settle", INVOICES, invoicesAbi, [id]);
      log(`invoice ${id}: ${offer.reservations === inv.reservation && offer.status === 3 ? "paid to its merchant" : "lapsed"} ${hash}`);
    } catch (e) {
      log(`invoice ${id}: settle failed: ${revertName(e)}`);
    }
  }
}

log(`keeper ${account.address} on chain ${chainId}: relay ${RELAY}, lifeboat ${LIFEBOAT}${INVOICES ? `, invoices ${INVOICES}` : ""}, bitcoin ${NETWORK}`);
for (;;) {
  for (const [name, task] of [["relay", syncRelay], ["settle", settle], ["invoices", settleInvoices]] as const) {
    try {
      let timer: NodeJS.Timeout | undefined;
      await Promise.race([
        task(),
        new Promise((_, reject) => (timer = setTimeout(() => reject(new Error("timed out after 5 min")), ROUND_TIMEOUT))),
      ]).finally(() => clearTimeout(timer));
    } catch (e) {
      log(`${name} round failed: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  if (process.env.ONCE) break;
  if (LOOP_UNTIL && Date.now() + INTERVAL > LOOP_UNTIL) break;
  await new Promise((r) => setTimeout(r, INTERVAL));
}
