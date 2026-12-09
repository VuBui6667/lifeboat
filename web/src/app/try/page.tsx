"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Hex } from "viem";
import { usePublicClient } from "wagmi";
import { btcRelayAbi, claimArgs, esploraFor, explorerFor, lifeboatAbi, reverseHex } from "@aevum-kit/aevum";
import { Stop, type JourneyState } from "@/components/Journey";
import { bitcoinNetwork } from "@/lib/env";
import { sats, short, useContracts, useOffers } from "@/lib/lifeboat";

type Step = { title: string; chain: string; state: JourneyState; detail: ReactNode };
type Proof = { txid: Hex; height: bigint; siblings: Hex[]; index: bigint; minConf: bigint };
type Output = { address: string; value: number };

const TXID = /^[0-9a-f]{64}$/;

const STEPS: Omit<Step, "state" | "detail">[] = [
  { title: "Mined in a block", chain: "Bitcoin" },
  { title: "Block verified by BtcRelay", chain: "Aevum" },
  { title: "Merkle proof built", chain: "Bitcoin" },
  { title: "BtcRelay.verifyTx", chain: "Aevum" },
];
const fresh = (): Step[] => STEPS.map((s) => ({ ...s, state: "later", detail: "waiting" }));

async function esplora<T>(path: string, json = true): Promise<T> {
  const res = await fetch(`${esploraFor(bitcoinNetwork)}${path}`, { signal: AbortSignal.timeout(20_000) });
  if (res.status === 404 || res.status === 400) throw new Error("not-found");
  if (!res.ok) throw new Error(`mempool.space answered ${res.status}`);
  return (json ? res.json() : res.text()) as Promise<T>;
}

/** Try it without a wallet: run the exact check Lifeboat settles on, read-only, against the live contract. */
export default function TryPage() {
  const { relay, boat, chainId, net } = useContracts();
  const client = usePublicClient({ chainId });
  const { offers } = useOffers();
  const [txid, setTxid] = useState("");
  const [steps, setSteps] = useState<Step[]>(fresh);
  const [running, setRunning] = useState(false);
  const [proof, setProof] = useState<Proof | null>(null);
  const [outputs, setOutputs] = useState<Output[]>([]);
  const [tamper, setTamper] = useState<{ which: string; result: boolean } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const explorer = explorerFor(bitcoinNetwork);
  const landed = offers.find((o) => o.status === "Filled");
  const landedTx = landed ? landed.filledTx.slice(2) : undefined;
  const settledBy = offers.find((o) => o.status === "Filled" && o.filledTx.slice(2) === txid);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("tx")?.trim().toLowerCase();
    if (q && TXID.test(q)) void run(q, false);
    // Run once, for a shared link.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /** `focus`: move focus to the result when done; not for a check that started on its own from a shared link. */
  async function run(input: string, focus = true) {
    const id = input.trim().toLowerCase();
    setTxid(id);
    setProof(null);
    setOutputs([]);
    setTamper(null);
    setProblem(null);
    if (!TXID.test(id)) {
      setProblem("A transaction id is 64 hex characters, like the one in a block explorer's address bar.");
      return;
    }
    if (!client || !relay) return;
    const s = fresh();
    const set = (i: number, state: JourneyState, detail: ReactNode) => {
      s[i] = { ...s[i], state, detail };
      setSteps([...s]);
    };
    const stop = (i: number, detail: ReactNode) => {
      set(i, "bad", detail);
      for (let k = i + 1; k < s.length; k++) set(k, "later", "not run");
    };
    setRunning(true);
    try {
      // 1. Bitcoin: where was it mined?
      set(0, "now", "asking mempool.space…");
      let tx: { status: { confirmed: boolean; block_height?: number; block_hash?: string; block_time?: number }; vout: { scriptpubkey_address?: string; value: number }[] };
      try {
        tx = await esplora(`/tx/${id}`);
      } catch (e) {
        if (e instanceof Error && e.message === "not-found") return stop(0, `mempool.space doesn't know this transaction on Bitcoin ${bitcoinNetwork}.`);
        throw e;
      }
      setOutputs(tx.vout.map((v) => ({ address: v.scriptpubkey_address ?? "(no address)", value: v.value })));
      if (!tx.status.confirmed || tx.status.block_height === undefined || !tx.status.block_hash) {
        return stop(0, "Not in a block yet. Lifeboat can only settle a mined payment; try again after the next block.");
      }
      const height = BigInt(tx.status.block_height);
      const blockHash = tx.status.block_hash;
      set(0, "done", (
        <>
          block {sats(height)} ·{" "}
          <a href={`${explorer}/block/${blockHash}`} target="_blank" rel="noreferrer" className="mono">
            {short(blockHash, 8)}
          </a>
        </>
      ));

      // 2. Aevum: does the light client hold that same block?
      set(1, "now", "reading BtcRelay on Aevum…");
      const [[tipHeight], checkpoint, minConf] = await Promise.all([
        client.readContract({ address: relay, abi: btcRelayAbi, functionName: "tip" }),
        client.readContract({ address: relay, abi: btcRelayAbi, functionName: "checkpointHeight" }),
        boat ? client.readContract({ address: boat, abi: lifeboatAbi, functionName: "minConfirmations" }).then(BigInt) : Promise.resolve(1n),
      ]);
      if (height < checkpoint) return stop(1, `Block ${sats(height)} is older than the light client's checkpoint (${sats(checkpoint)}). Try a recent transaction.`);
      if (height > tipHeight) {
        return stop(1, `Aevum has verified Bitcoin up to block ${sats(tipHeight)}. Keepers add block ${sats(height)} within minutes; check again then.`);
      }
      const stored = await client.readContract({ address: relay, abi: btcRelayAbi, functionName: "blockAt", args: [height] });
      if (reverseHex(stored.hash.slice(2)) !== blockHash) {
        return stop(1, `Aevum holds a different block at height ${sats(height)}: Bitcoin reorganised and the light client hasn't caught up.`);
      }
      const conf = await client.readContract({ address: relay, abi: btcRelayAbi, functionName: "confirmations", args: [height, stored.hash] });
      if (conf < minConf) {
        return stop(
          1,
          `Aevum has this block, with ${conf} of the ${minConf} confirmation${minConf === 1n ? "" : "s"} Lifeboat needs. BtcRelay counts confirmations in work, and testnet4's newest blocks are often easy minimum-difficulty ones, so it can take a while. Try an older transaction, or check again later.`,
        );
      }
      set(1, "done", `same block hash, proof-of-work checked when a keeper submitted it · ${sats(conf)} confirmation${conf === 1n ? "" : "s"}, counted in work`);

      // 3. Bitcoin: the Merkle path from the transaction to the block's root.
      set(2, "now", "fetching the proof from mempool.space…");
      const a = await claimArgs(bitcoinNetwork, id);
      const p: Proof = { txid: `0x${reverseHex(id)}`, height, siblings: a.siblings, index: a.index, minConf };
      set(2, "done", `${a.siblings.length} sibling hash${a.siblings.length === 1 ? "" : "es"} · position ${a.index} in the block`);

      // 4. Aevum: the contract's own check, the one claim() runs before paying out.
      set(3, "now", "calling verifyTx on Aevum…");
      const ok = await client.readContract({
        address: relay,
        abi: btcRelayAbi,
        functionName: "verifyTx",
        args: [p.txid, p.height, p.siblings, p.index, p.minConf],
      });
      if (!ok) return stop(3, `returned false: the block has fewer than ${minConf} confirmation${minConf === 1n ? "" : "s"} on Aevum, or the proof doesn't reach its Merkle root.`);
      set(3, "done", `returned true, with at least ${minConf} confirmation${minConf === 1n ? "" : "s"} required`);
      setProof(p);
      if (focus) setTimeout(() => resultRef.current?.focus(), 0);
    } catch (e) {
      const i = s.findIndex((x) => x.state === "now");
      stop(i < 0 ? 0 : i, `Couldn't finish: ${e instanceof Error ? e.message : String(e)}. Try again in a moment.`);
    } finally {
      setRunning(false);
    }
  }

  /** Change one byte of the proof and ask the contract again: it must say no. */
  async function tamperWith() {
    if (!proof || !client || !relay) return;
    const flip = (h: Hex): Hex => `${h.slice(0, -2)}${((parseInt(h.slice(-2), 16) ^ 1).toString(16)).padStart(2, "0")}` as Hex;
    const which = proof.siblings.length ? "the first sibling hash" : "the transaction id";
    const siblings = proof.siblings.length ? [flip(proof.siblings[0]), ...proof.siblings.slice(1)] : proof.siblings;
    const id = proof.siblings.length ? proof.txid : flip(proof.txid);
    const result = await client.readContract({ address: relay, abi: btcRelayAbi, functionName: "verifyTx", args: [id, proof.height, siblings, proof.index, proof.minConf] });
    setTamper({ which, result });
  }

  async function recent() {
    if (!client || !relay) return;
    setProblem(null);
    setRunning(true);
    try {
      const [[tipHeight], checkpoint, minConf] = await Promise.all([
        client.readContract({ address: relay, abi: btcRelayAbi, functionName: "tip" }),
        client.readContract({ address: relay, abi: btcRelayAbi, functionName: "checkpointHeight" }),
        boat ? client.readContract({ address: boat, abi: lifeboatAbi, functionName: "minConfirmations" }).then(BigInt) : Promise.resolve(1n),
      ]);
      // The newest testnet4 blocks can be contested or still short of work-counted confirmations, and many
      // hold only the coinbase: walk down to a settled block, on the same chain as Bitcoin, with a real transaction.
      let ids: string[] | undefined;
      for (let h = tipHeight; h >= checkpoint && h >= tipHeight - 40n && !ids; h--) {
        const stored = await client.readContract({ address: relay, abi: btcRelayAbi, functionName: "blockAt", args: [h] });
        const conf = await client.readContract({ address: relay, abi: btcRelayAbi, functionName: "confirmations", args: [h, stored.hash] });
        if (conf < minConf) continue;
        const onBitcoin = (await esplora<string>(`/block-height/${h}`, false)).trim();
        if (reverseHex(stored.hash.slice(2)) !== onBitcoin) continue;
        const txids = await esplora<string[]>(`/block/${onBitcoin}/txids`);
        if (txids.length > 1) ids = txids;
      }
      if (!ids) throw new Error("no recent block is settled on Aevum yet; try again in a few minutes");
      // Skip the coinbase: a payment is an ordinary transaction.
      const pick = ids[1 + Math.floor(Math.random() * (ids.length - 1))];
      setRunning(false);
      await run(pick);
    } catch (e) {
      setProblem(`Couldn't pick a recent transaction: ${e instanceof Error ? e.message : String(e)}.`);
      setRunning(false);
    }
  }

  const started = steps.some((s) => s.state !== "later");

  return (
    <main className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">Try it · no wallet, nothing to sign</p>
          <h1>Prove a Bitcoin payment on Aevum</h1>
          <p className="lede">
            Lifeboat pays out only when one check passes: BtcRelay, the Bitcoin light client inside an Aevum contract, confirms the payment
            sits in a Bitcoin block it verified. Run that same check here on any Bitcoin {bitcoinNetwork} transaction. It&apos;s a read
            from {net.label}, so there&apos;s no wallet to connect and no gas.
          </p>
        </div>
      </div>

      <section className="stack" aria-labelledby="check">
        <h2 id="check" className="sr-only">
          Check a transaction
        </h2>
        <form
          className="try-form"
          onSubmit={(e) => {
            e.preventDefault();
            void run(txid);
          }}
        >
          <label>
            Bitcoin {bitcoinNetwork} transaction id
            <input
              className="field"
              value={txid}
              spellCheck={false}
              autoComplete="off"
              placeholder="64 hex characters"
              aria-invalid={Boolean(problem)}
              aria-describedby="try-hint"
              onChange={(e) => setTxid(e.target.value.trim().toLowerCase())}
            />
          </label>
          <button type="submit" className="btn big" disabled={running || !relay}>
            {running ? "Checking…" : "Check on Aevum"}
          </button>
        </form>
        <div className="try-picks" id="try-hint">
          {problem ? (
            <span className="hint bad" role="alert">
              {problem}
            </span>
          ) : (
            <span className="fine">No transaction handy? Use one of these:</span>
          )}
          {landedTx && (
            <button type="button" disabled={running} onClick={() => void run(landedTx)}>
              The payment that settled offer #{landed!.id.toString()}
            </button>
          )}
          <button type="button" disabled={running || !relay} onClick={() => void recent()}>
            A random transaction from a recent block
          </button>
        </div>
      </section>

      {started && (
        <div className="trade">
          <section aria-labelledby="steps" className="stack">
            <h2 id="steps">The check</h2>
            <ol className="journey" aria-live="polite">
              {steps.map((s) => (
                <Stop key={s.title} {...s} />
              ))}
            </ol>
          </section>

          <section aria-labelledby="result" className="stack" ref={resultRef} tabIndex={-1}>
            <h2 id="result">What it proves</h2>
            {proof ? (
              <>
                <div className="notice good">
                  <strong>Verified by Aevum.</strong>
                  <span>
                    Transaction{" "}
                    <a href={`${explorer}/tx/${txid}`} target="_blank" rel="noreferrer" className="mono">
                      {short(txid, 8)}
                    </a>{" "}
                    is in Bitcoin block {sats(proof.height)}, and the Aevum contract checked it itself. A Lifeboat offer reserved for one of these
                    exact outputs would settle with this proof:
                  </span>
                  <ul className="outs">
                    {outputs.map((o, i) => (
                      <li key={i}>
                        {sats(o.value)} sats → {o.address}
                      </li>
                    ))}
                  </ul>
                </div>
                {settledBy && (
                  <p>
                    It did: this payment settled <Link href={`/offer?id=${settledBy.id}`}>offer #{settledBy.id.toString()} →</Link>
                  </p>
                )}
                <div className="stack" style={{ gap: 10 }}>
                  <p className="fine">Is the check real? Change one byte of the proof and ask the contract again.</p>
                  <div>
                    <button type="button" className="btn ghost" onClick={() => void tamperWith()}>
                      Tamper with the proof
                    </button>
                  </div>
                  {tamper && (
                    <p className={`notice ${tamper.result ? "bad" : "warn"}`} role="status">
                      {tamper.result
                        ? "verifyTx still returned true. That shouldn't happen; please report it."
                        : `verifyTx returned false. One flipped bit in ${tamper.which} no longer hashes up to the Merkle root Aevum stored for block ${sats(proof.height)}, so no payout.`}
                    </p>
                  )}
                </div>
              </>
            ) : running ? (
              <p className="fine">Checking…</p>
            ) : (
              <p className="fine">The check stopped at the step marked in red; its note says why.</p>
            )}
            <p className="fine">
              Next: <Link href="/">reserve a seat on the board</Link> to do it for real, or watch the light client on{" "}
              <Link href="/relay">its own page</Link>.
            </p>
          </section>
        </div>
      )}
    </main>
  );
}
