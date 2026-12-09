"use client";

import { useReadContract, useReadContracts } from "wagmi";
import { btcRelayAbi, explorerFor, reverseHex } from "@aevum-kit/aevum";
import { RelayStrip } from "@/components/RelayStrip";
import { bitcoinNetwork } from "@/lib/env";
import { short, useContracts, useRelayStatus } from "@/lib/lifeboat";

const SHOWN = 12;

/** Testnet4 lets a block use the minimum difficulty when it comes 20 minutes after its parent. */
const MIN_BITS = 0x1d00ffff;

export default function RelayPage() {
  const { relay, chainId, net } = useContracts();
  const status = useRelayStatus();
  const checkpoint = useReadContract({ address: relay, abi: btcRelayAbi, functionName: "checkpointHeight", chainId, query: { enabled: Boolean(relay) } });
  const tip = status.relayHeight !== undefined ? Number(status.relayHeight) : undefined;
  const from = checkpoint.data !== undefined ? Number(checkpoint.data) : 0;
  const heights = tip === undefined ? [] : Array.from({ length: Math.min(SHOWN, tip - from + 1) }, (_, i) => tip - i);
  const blocks = useReadContracts({
    contracts: heights.map((h) => ({ address: relay, abi: btcRelayAbi, functionName: "blockAt", args: [BigInt(h)], chainId }) as const),
    query: { enabled: heights.length > 0, refetchInterval: 15_000 },
  });
  const explorer = explorerFor(bitcoinNetwork);

  return (
    <main className="shell">
      <div className="page-head">
        <div>
          <p className="eyebrow">BtcRelay · Bitcoin light client on Aevum</p>
          <h1>Bitcoin, as Aevum sees it</h1>
          <p className="lede">
            Keepers submit raw 80-byte Bitcoin headers. The contract checks each one itself: the link to its parent, the proof-of-work
            against the target, the difficulty retarget every 2,016 blocks (with testnet4&apos;s 20-minute rule and BIP94), and the
            median-time-past. Only the chain with the most work wins. No keeper is trusted; anyone can run one.
          </p>
        </div>
      </div>

      <RelayStrip />

      <section className="card flush">
        <div style={{ padding: "18px 20px 6px" }}>
          <h2>Newest verified blocks</h2>
          <p className="fine" style={{ marginTop: 6 }}>
            Times are what each miner wrote in the header. Testnet4 miners often write a time up to two hours ahead, which is valid
            under Bitcoin&apos;s rules.
          </p>
        </div>
        {!relay ? (
          <p className="empty">BtcRelay isn&apos;t deployed on {net.label} yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Height</th>
                  <th>Block hash</th>
                  <th>Header time</th>
                  <th>Difficulty</th>
                </tr>
              </thead>
              <tbody>
                {heights.map((h, i) => {
                  const b = blocks.data?.[i];
                  const block = b?.status === "success" ? (b.result as { hash: `0x${string}`; time: number | bigint; bits: number | bigint }) : undefined;
                  const hash = block ? reverseHex(block.hash.slice(2)) : undefined;
                  return (
                    <tr key={h}>
                      <td className="num btc">{h.toLocaleString("en-US")}</td>
                      <td className="mono">
                        {hash ? (
                          <a href={`${explorer}/block/${hash}`} target="_blank" rel="noreferrer">
                            {short(hash, 10)}
                          </a>
                        ) : (
                          "…"
                        )}
                      </td>
                      <td className="num">
                        {block ? new Date(Number(block.time) * 1000).toLocaleString("en-US", { dateStyle: "short", timeStyle: "short" }) : "…"}
                        {block && Number(block.time) * 1000 > Date.now() ? <span style={{ color: "var(--muted)" }} title="testnet4 miners may stamp a block up to two hours ahead of real time"> · stamped ahead of the clock</span> : null}
                      </td>
                      <td>
                        {block ? (
                          Number(block.bits) === MIN_BITS ? (
                            <span className="status Cancelled" title="Counts as almost no work toward confirmations">minimum (20-min rule)</span>
                          ) : (
                            <span className="status Filled">full</span>
                          )
                        ) : (
                          "…"
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card">
        <h2>Contracts</h2>
        <dl className="kv" style={{ marginTop: 12 }}>
          <dt>BtcRelay</dt>
          <dd>{relay ?? "not deployed"}</dd>
          <dt>Lifeboat</dt>
          <dd>{net.lifeboat ?? "not deployed"}</dd>
          <dt>Checkpoint</dt>
          <dd>{checkpoint.data !== undefined ? `Bitcoin ${bitcoinNetwork} block ${Number(checkpoint.data).toLocaleString("en-US")}` : "…"}</dd>
        </dl>
      </section>
    </main>
  );
}
