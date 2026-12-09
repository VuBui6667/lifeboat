// Sets up and exercises a Purser (a maker's smart account) on Aevum testnet.
//
//   tsx src/desk.ts setup       deploy Purser for the owner, register the agent's ERC-8004 identity,
//                               approve payout addresses, fund it and grant the agent its mandate
//   tsx src/desk.ts guardrails  the agent and a stranger try what the mandate forbids; each try is a
//                               real transaction the contract refuses, listed with its explorer link
//   tsx src/desk.ts status      the mandate, what is left of it, and the Purser's balance
//
// Keys are throwaway test keys in 600-mode files under ~/.lifeboat: ops.key (the owner, which is
// also the maker of the first offers), agent.key, rogue.key and btc-payout-<n>.key. State (the
// Purser address and the agent's ERC-8004 id) goes to ~/.lifeboat/desk.json.
//
// Env: LIFEBOAT, OWNER_KEY_FILE (default ~/.lifeboat/ops.key), AGENT_URI, PAYOUTS (default 12),
//      FUND (tUSD8 to move into Purser, default all the owner holds), EXPIRES (ISO date).
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { formatUnits, keccak256 as keccak, parseEther, parseEventLogs, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import {
  AGENT_IDENTITY_ADDRESS,
  agentIdentityAbi,
  erc20Abi,
  lifeboatAbi,
  purserAbi,
  scriptToAddress,
  TUSD8_ADDRESS,
  txUrl,
} from "@aevum-kit/aevum";
import { client, keyDir, keyFile, log, p2wpkh, readKey, send, sendRefused, walletFor } from "./wallet";

const LIFEBOAT = (process.env.LIFEBOAT ?? "0x024F685603fC93dbd2206879127B789231748EeD") as Address;
const AGENT_URI = process.env.AGENT_URI ?? "https://lifeboat-aevum.pages.dev/agent.json";
const PAYOUTS = Number(process.env.PAYOUTS ?? 12);
const EXPIRES = BigInt(Math.floor(new Date(process.env.EXPIRES ?? "2026-12-20T00:00:00Z").getTime() / 1000));
const MAX_OFFER = 5_000_000n; // 5 tUSD8
const CAP = 25_000_000n; // 25 tUSD8 over the mandate
const FLOOR_SHARE = 0.9; // the floor sits 10% under the market at grant time

const owner = privateKeyToAccount(readKey(process.env.OWNER_KEY_FILE ?? join(keyDir, "ops.key")));
const agent = privateKeyToAccount(keyFile("agent.key"));
const rogue = privateKeyToAccount(keyFile("rogue.key"));

const stateFile = join(keyDir, "desk.json");
type State = { purser?: Address; deployBlock?: string; agentId?: string };
const state: State = existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, "utf8")) : {};
const save = () => writeFileSync(stateFile, JSON.stringify(state, null, 1) + "\n");

/** Satoshis per US dollar from mempool.space's BTC price (tUSD8 tracks the dollar). */
export async function satsPerDollar(): Promise<number> {
  const r = await fetch("https://mempool.space/api/v1/prices", { signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`price feed: HTTP ${r.status}`);
  const { USD } = (await r.json()) as { USD: number };
  if (!(USD > 1000)) throw new Error(`price feed: odd BTC price ${USD}`);
  return 1e8 / USD;
}

async function topUp(to: Address, min: bigint, amount: bigint) {
  if ((await client.getBalance({ address: to })) >= min) return;
  const hash = await walletFor(owner).sendTransaction({ to, value: amount, type: "legacy" });
  await client.waitForTransactionReceipt({ hash });
  log(`gas for ${to}: ${hash}`);
}

async function setup() {
  log("owner ", owner.address);
  log("agent ", agent.address);
  await topUp(agent.address, parseEther("0.02"), parseEther("0.05"));
  await topUp(rogue.address, parseEther("0.005"), parseEther("0.01"));

  if (!state.agentId) {
    const { hash, receipt } = await send(agent, AGENT_IDENTITY_ADDRESS, agentIdentityAbi, "register", [AGENT_URI]);
    const minted = parseEventLogs({ abi: agentIdentityAbi, eventName: "Transfer", logs: receipt.logs }).find(
      (l) => l.args.to.toLowerCase() === agent.address.toLowerCase(),
    );
    if (!minted) throw new Error(`register ${hash}: no identity minted`);
    state.agentId = minted.args.tokenId.toString();
    save();
    log(`ERC-8004 identity #${state.agentId} registered for the agent: ${txUrl(hash)}`);
  }

  if (!state.purser) {
    const out = JSON.parse(readFileSync(new URL("../../contracts/out/Purser.sol/Purser.json", import.meta.url), "utf8"));
    const hash = await walletFor(owner).deployContract({
      abi: purserAbi,
      bytecode: out.bytecode.object as Hex,
      args: [owner.address, LIFEBOAT, AGENT_IDENTITY_ADDRESS],
      type: "legacy",
    });
    const receipt = await client.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success" || !receipt.contractAddress) throw new Error(`deploy failed: ${hash}`);
    state.purser = receipt.contractAddress;
    state.deployBlock = receipt.blockNumber.toString();
    save();
    log(`Purser deployed at ${state.purser} (block ${state.deployBlock}): ${txUrl(hash)}`);
  }
  const purser = state.purser;

  // Payout addresses: fresh testnet4 keys held by the owner, approved for the agent's offers.
  const fresh: Hex[] = [];
  for (let n = 1; n <= PAYOUTS; n++) {
    const script = p2wpkh(keyFile(`btc-payout-${n}.key`));
    const [allowed, used] = await Promise.all([
      client.readContract({ address: purser, abi: purserAbi, functionName: "payoutAllowed", args: [keccak(script)] }),
      client.readContract({ address: LIFEBOAT, abi: lifeboatAbi, functionName: "offerByScript", args: [keccak(script)] }),
    ]);
    if (!allowed && used === 0n) fresh.push(script);
  }
  if (fresh.length) {
    const { hash } = await send(owner, purser, purserAbi, "addPayouts", [fresh]);
    log(`approved ${fresh.length} payout addresses (${fresh.map((s) => scriptToAddress(s, "testnet4")).join(", ")}): ${txUrl(hash)}`);
  }

  const held = await client.readContract({ address: TUSD8_ADDRESS, abi: erc20Abi, functionName: "balanceOf", args: [owner.address] });
  const fund = process.env.FUND ? BigInt(Math.round(Number(process.env.FUND) * 1e6)) : held;
  if (fund > 0n && fund <= held) {
    const { hash } = await send(owner, TUSD8_ADDRESS, erc20Abi, "transfer", [purser, fund]);
    log(`moved ${formatUnits(fund, 6)} tUSD8 into Purser: ${txUrl(hash)}`);
  }

  const m = await client.readContract({ address: purser, abi: purserAbi, functionName: "mandate", args: [agent.address] });
  if (!m.active || m.expiresAt !== EXPIRES) {
    const floor = BigInt(Math.floor((await satsPerDollar()) * FLOOR_SHARE));
    const { hash } = await send(owner, purser, purserAbi, "grant", [
      agent.address,
      BigInt(state.agentId),
      EXPIRES,
      floor,
      MAX_OFFER,
      CAP,
    ]);
    log(`mandate granted: agent #${state.agentId}, floor ${floor} sats/tUSD8, ≤5 tUSD8 an offer, cap 25 tUSD8, until ${new Date(Number(EXPIRES) * 1000).toISOString()}: ${txUrl(hash)}`);
  }
  await status();
}

async function status() {
  const purser = state.purser;
  if (!purser) throw new Error("no Purser yet: run setup");
  const [m, room, bal] = await Promise.all([
    client.readContract({ address: purser, abi: purserAbi, functionName: "mandate", args: [agent.address] }),
    client.readContract({ address: purser, abi: purserAbi, functionName: "room", args: [agent.address] }),
    client.readContract({ address: TUSD8_ADDRESS, abi: erc20Abi, functionName: "balanceOf", args: [purser] }),
  ]);
  log(`Purser ${purser}: ${formatUnits(bal, 6)} tUSD8`);
  log(`agent #${m.agentId} ${room[0] ? "live" : "NOT live"}, committed ${formatUnits(m.committed, 6)} of ${formatUnits(m.cap, 6)}, floor ${m.minSatsPerToken} sats/tUSD8, until ${new Date(Number(m.expiresAt) * 1000).toISOString()}`);
}

async function guardrails() {
  const purser = state.purser;
  if (!purser) throw new Error("no Purser yet: run setup");
  const m = await client.readContract({ address: purser, abi: purserAbi, functionName: "mandate", args: [agent.address] });
  const thief = p2wpkh(keyFile("btc-thief.key")); // an address the owner never approved
  const good = p2wpkh(keyFile("btc-payout-1.key"));
  const fair = (amount: bigint) => (m.minSatsPerToken * amount) / 1_000_000n + 50n;
  const rows: string[] = [];
  const attempt = async (who: string, what: string, account: typeof agent, fn: string, args: unknown[]) => {
    const { hash, error, status } = await sendRefused(account, purser, purserAbi, fn, args);
    rows.push(`| ${who} | ${what} | \`${error}\` | [${hash.slice(0, 10)}…](${txUrl(hash)}) |`);
    log(`${who}: ${what} → ${status === "reverted" ? `refused (${error})` : "NOT REFUSED"} ${hash}`);
  };

  await attempt("agent", "send the bitcoin to an address the owner never approved", agent, "postAsAgent", [1_000_000n, fair(1_000_000n), thief]);
  await attempt("agent", "sell below the owner's price floor", agent, "postAsAgent", [1_000_000n, fair(1_000_000n) / 2n, good]);
  await attempt("agent", "post one offer above its 5 tUSD8 limit", agent, "postAsAgent", [6_000_000n, fair(6_000_000n), good]);
  await attempt("agent", "withdraw the owner's tUSD8 to itself", agent, "withdraw", [agent.address, 1_000_000n]);
  await attempt("stranger", "post with no mandate at all", rogue, "postAsAgent", [1_000_000n, fair(1_000_000n), good]);

  // Revocation: grant a second agent a mandate, revoke it, and show it is dead at once.
  const g = await send(owner, purser, purserAbi, "grant", [rogue.address, 0n, BigInt(Math.floor(Date.now() / 1000) + 3600), m.minSatsPerToken, 1_000_000n, 1_000_000n]);
  const r = await send(owner, purser, purserAbi, "revoke", [rogue.address]);
  rows.push(`| owner | grant a second agent a 1-hour mandate, then revoke it | (allowed) | [grant](${txUrl(g.hash)}), [revoke](${txUrl(r.hash)}) |`);
  await attempt("revoked agent", "post right after being revoked", rogue, "postAsAgent", [1_000_000n, fair(1_000_000n), good]);

  console.log("\n| Who | Tries to | Refused with | Transaction |\n|---|---|---|---|\n" + rows.join("\n"));
}

const cmd = process.argv[2];
if (cmd === "setup") await setup();
else if (cmd === "guardrails") await guardrails();
else if (cmd === "status") await status();
else {
  console.error("usage: tsx src/desk.ts setup | guardrails | status");
  process.exit(1);
}
