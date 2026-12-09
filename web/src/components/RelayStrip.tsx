"use client";

import { explorerFor, reverseHex } from "@aevum-kit/aevum";
import { bitcoinNetwork } from "@/lib/env";
import { short, useRelayStatus } from "@/lib/lifeboat";

/** Bitcoin's tip next to what the light client on Aevum has verified. */
export function RelayStrip() {
  const s = useRelayStatus();
  const age = s.relayTime ? Math.max(0, Math.round((Date.now() / 1000 - s.relayTime) / 60)) : undefined;
  const healthy = s.behind !== undefined && s.behind <= 2;
  return (
    <section className="chains" aria-label="Bitcoin light client status">
      <div>
        <span className="label">Bitcoin {bitcoinNetwork} tip</span>
        <span className="value btc">{s.bitcoinHeight?.toLocaleString("en-US") ?? "…"}</span>
        <span className="note">
          from <a href={explorerFor(bitcoinNetwork)} target="_blank" rel="noreferrer">mempool.space</a>
        </span>
      </div>
      <div>
        <span className="label">Verified on Aevum</span>
        <span className="value btc">{s.relayHeight !== undefined ? Number(s.relayHeight).toLocaleString("en-US") : "…"}</span>
        <span className="note mono">{s.relayHash ? short(reverseHex(s.relayHash.slice(2)), 8) : " "}</span>
      </div>
      <div>
        <span className="label">Light client</span>
        <span className="value" style={{ color: healthy ? "var(--good)" : "var(--warn)" }}>
          {s.behind === undefined ? "…" : s.behind === 0 ? "in sync" : `${s.behind} behind`}
        </span>
        <span className="note">
          {age !== undefined ? `newest verified block mined ${age} min ago` : "BtcRelay checks every header's proof-of-work itself"}
        </span>
      </div>
    </section>
  );
}
